import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { render, screen, waitFor, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { BASE_PATH_DEFAULT, type Message } from '@api/index';
import { ToastService } from '@shared/components/toast/toast.service';
import { provideTestTranslations } from '@testing/index';

import { skeletonShapeOf } from '../data/skeleton-shape.fixture';
import { MARITIME_LOGISTICS } from '../data/account.fixture';
import { AccountStore } from '../state/account.store';
import { Communication } from './communication.component';

function message(id: number, status: Message['status'], sentAt: string): Message {
  return {
    id,
    accountId: 3,
    subject: `Subject ${String(id)}`,
    sender: 'Michael Roberts',
    sentAt,
    body: `Body ${String(id)}`,
    status,
    attachments: [],
    version: 1,
  };
}

const NEW_LATE = message(1, 'new', '2025-04-05T15:30:00Z');
const NEW_EARLY = message(2, 'new', '2025-04-05T10:10:00Z');
const RESPONDED = message(3, 'responded', '2025-03-25T13:45:00Z');
const READ = message(4, 'read', '2025-02-28T09:05:00Z');
const ALL = [NEW_LATE, NEW_EARLY, RESPONDED, READ];

async function renderCommunication() {
  const view = await render(Communication, {
    providers: [
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: AccountStore, useValue: { account: signal(MARITIME_LOGISTICS) } },
    ],
    routes: [],
  });
  return { ...view, http: view.fixture.debugElement.injector.get(HttpTestingController) };
}

/** The one pending request for the messages, checked against the query params it must carry. */
function messagesRequest(http: HttpTestingController, extra: Record<string, string> = {}) {
  const expected = { accountId: '3', _sort: 'sentAt', _order: 'desc', ...extra };
  return http.expectOne((request) => {
    const actual = Object.fromEntries(request.params.keys().map((k) => [k, request.params.get(k)]));
    return (
      request.url === '/api/messages' &&
      Object.keys(actual).length === Object.keys(expected).length &&
      Object.entries(expected).every(([key, value]) => actual[key] === value)
    );
  });
}

async function renderLoaded(messages: Message[] = ALL) {
  const view = await renderCommunication();
  messagesRequest(view.http).flush(messages);
  await screen.findByText(messages[0]?.subject ?? '');
  return view;
}

/** The subjects of the cards on screen, in document order. */
function subjects(): string[] {
  return screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent.trim());
}

describe('Communication', () => {
  it('AC-ACCT-15 titles the section Communication and shows a card for each message, newest first', async () => {
    await renderLoaded();

    expect(screen.getByRole('heading', { level: 2, name: 'Communication' })).toBeTruthy();
    expect(subjects()).toEqual(['Subject 1', 'Subject 2', 'Subject 3', 'Subject 4']);
  });

  it('AC-ACCT-16 has the search field, Filter and Group, and no Sort or New', async () => {
    await renderLoaded();

    expect(screen.getByRole('searchbox', { name: 'Search messages' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Group' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sort' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ New' })).toBeNull();
  });

  it('AC-UI-21 AC-TEST-10 the loading Communication is a rows skeleton marked communication', async () => {
    const { container } = await renderCommunication();

    expect(skeletonShapeOf(container, 'communication')).toBe('rows');
  });

  it('AC-ACCT-15 shows a loading state until the messages arrive, then an error with Retry that asks again', async () => {
    const { http } = await renderCommunication();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();

    messagesRequest(http).flush('boom', { status: 500, statusText: 'Server Error' });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Retry' }));
    messagesRequest(http).flush([NEW_LATE]);

    expect(await screen.findByText('Subject 1')).toBeTruthy();
  });

  it('AC-ACCT-16 says so when no message matches', async () => {
    const { http } = await renderCommunication();
    messagesRequest(http).flush([]);

    expect(await screen.findByText('No messages to show.')).toBeTruthy();
  });

  it('AC-ACCT-16 typing in the search field refetches with q once, 300 ms after the last keystroke', async () => {
    const { http } = await renderLoaded();
    const field = screen.getByRole('searchbox', { name: 'Search messages' });

    await userEvent.setup().type(field, 'work');
    http.expectNone((request) => request.url === '/api/messages');

    let pending: TestRequest | undefined;
    await waitFor(
      () => {
        pending = messagesRequest(http, { q: 'work' });
      },
      { timeout: 1000 },
    );
    pending?.flush([NEW_EARLY]);
    expect(await screen.findByText('Subject 2')).toBeTruthy();
    expect(screen.queryByText('Subject 1')).toBeNull();
    http.expectNone((request) => request.url === '/api/messages');
  });

  it('AC-ACCT-16 the Filter panel offers All, New and Responded and refetches with the status', async () => {
    const { http } = await renderLoaded();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Filter' }));
    const panel = await screen.findByRole('dialog', { name: 'Filters' });
    await user.click(within(panel).getByRole('combobox', { name: 'Status' }));
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(options.map((option) => option.textContent.trim())).toEqual(['All', 'New', 'Responded']);

    await user.click(screen.getByRole('option', { name: 'Responded' }));
    await waitFor(() => {
      messagesRequest(http, { status: 'responded' }).flush([RESPONDED]);
    });

    expect(await screen.findByText('Subject 3')).toBeTruthy();
    expect(screen.queryByText('Subject 1')).toBeNull();
  });

  it('AC-ACCT-16 the Group menu offers None and Status; Status shows a group for each status, New first', async () => {
    const { http } = await renderLoaded();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Group' }));
    const items = screen.getAllByRole('menuitem').map((item) => item.textContent.trim());
    expect(items).toEqual(['None', 'Status']);
    await user.click(screen.getByRole('menuitem', { name: 'Status' }));

    http.expectNone((request) => request.url === '/api/messages');
    expect(
      within(screen.getByRole('group', { name: 'New' }))
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent.trim()),
    ).toEqual(['Subject 1', 'Subject 2']);
    expect(
      within(screen.getByRole('group', { name: 'Responded' })).getByRole('heading', {
        level: 3,
        name: 'Subject 3',
      }),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('group', { name: 'Read' })).getByRole('heading', {
        level: 3,
        name: 'Subject 4',
      }),
    ).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Group' }));
    await user.click(screen.getByRole('menuitem', { name: 'None' }));

    expect(screen.queryByRole('group')).toBeNull();
    expect(subjects()).toEqual(['Subject 1', 'Subject 2', 'Subject 3', 'Subject 4']);
  });
});

describe('Communication replies in groups', () => {
  /** Groups by status, then opens the reply form of the first, new, message and types a reply. */
  async function startReply() {
    const view = await renderLoaded();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Group' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Status' }));
    await user.click(await screen.findByRole('button', { name: 'Reply: Subject 1' }));
    await user.type(screen.getByRole('textbox', { name: 'Your reply' }), 'Thanks');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    view.http.expectOne('/api/session').flush({ id: 1, name: 'Arthur', initials: 'AR' });
    return { ...view, toasts: view.fixture.debugElement.injector.get(ToastService) };
  }

  it('AC-ACCT-18 AC-A11Y-08 a reply that moves its message to the Responded group is announced and gives the focus to the new card', async () => {
    const { http, toasts } = await startReply();

    http.expectOne('/api/messages/1/replies').flush({
      id: 9,
      messageId: 1,
      author: 'Arthur',
      body: 'Thanks',
      sentAt: '2025-04-06T08:00:00.000Z',
    });
    http.expectOne('/api/messages/1').flush({ ...NEW_LATE, status: 'responded', version: 2 });

    const responded = await screen.findByRole('group', { name: 'Responded' });
    await waitFor(() => {
      expect(within(responded).getByRole('heading', { name: 'Subject 1' })).toBeTruthy();
    });
    expect(screen.queryByRole('textbox', { name: 'Your reply' })).toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(
        within(responded).getByRole('button', { name: 'Reply: Subject 1' }),
      );
    });
    expect(toasts.toasts().map((toast) => [toast.messageKey, toast.kind])).toEqual([
      ['account.communication.replySent', 'success'],
    ]);
  });

  it('AC-ACCT-18 a reply that fails keeps its form and the text, in the card the message goes back to', async () => {
    const { http, toasts } = await startReply();

    http
      .expectOne('/api/messages/1/replies')
      .flush({ error: 'rejected' }, { status: 400, statusText: 'Bad Request' });

    const fresh = await screen.findByRole('group', { name: 'New' });
    await waitFor(() => {
      expect(
        within(fresh).getByRole<HTMLTextAreaElement>('textbox', { name: 'Your reply' }).value,
      ).toBe('Thanks');
    });
    expect(within(fresh).getByRole('heading', { name: 'Subject 1' })).toBeTruthy();
    expect(toasts.toasts().map((toast) => toast.kind)).toEqual(['error']);
  });
});
