import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ApplicationRef,
  EnvironmentInjector,
  createEnvironmentInjector,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { BASE_PATH_DEFAULT, type Message, type Reply } from '../../../api/generated';
import { SKIP_ERROR_TOAST } from '../../../core/http/error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from '../../../core/http/if-match/if-match.tokens';
import { ReferenceDataService } from '../../../core/data/reference-data.service';
import { ToastService } from '../../../shared/components/toast/toast.service';
import { MARITIME_LOGISTICS } from '../data/account.fixture';
import { AccountStore } from './account.store';
import { MessagesStore } from './messages.store';

const NEW_MESSAGE: Message = {
  id: 1,
  accountId: 3,
  subject: 'Policy Renewal - Auto Insurance 5/15/25',
  sender: 'Michael Roberts',
  sentAt: '2025-04-05T15:30:00Z',
  body: 'Hello Arthur',
  status: 'new',
  attachments: [],
  version: 4,
};
const OTHER_MESSAGE: Message = { ...NEW_MESSAGE, id: 2, subject: 'Other', version: 1 };

const SAVED_REPLY: Reply = {
  id: 9,
  messageId: 1,
  author: 'Arthur',
  body: 'Thanks, Michael.',
  sentAt: '2025-04-06T08:00:00.000Z',
};

const SESSION = { id: 1, name: 'Arthur', initials: 'AR' };

async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

async function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: AccountStore, useValue: { account: signal(MARITIME_LOGISTICS) } },
      { provide: ReferenceDataService, useValue: { session$: of(SESSION) } },
      MessagesStore,
    ],
  });
  const store = TestBed.inject(MessagesStore);
  const http = TestBed.inject(HttpTestingController);
  TestBed.tick();
  http.expectOne((r) => r.url === '/api/messages').flush([NEW_MESSAGE, OTHER_MESSAGE]);
  await settle();
  return { store, http, toasts: TestBed.inject(ToastService) };
}

function statusOf(store: MessagesStore, id: number): string | undefined {
  return store.messages().find((message) => message.id === id)?.status;
}

describe('MessagesStore reply', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true });
  });

  it('AC-ACCT-18 shows the reply and the Responded status at once, while the requests are pending', async () => {
    const { store, http } = await setup();

    void store.reply(1, '  Thanks, Michael.  ');

    expect(store.replies().get(1)).toEqual([
      expect.objectContaining({ author: 'Arthur', body: 'Thanks, Michael.', messageId: 1 }),
    ]);
    expect(statusOf(store, 1)).toBe('responded');
    expect(statusOf(store, 2)).toBe('new');
    expect(store.sending().has(1)).toBe(true);
    http.expectOne('/api/messages/1/replies');
  });

  it('AC-ACCT-18 posts the reply, then patches the message to responded with its version and no toast of its own', async () => {
    const { store, http } = await setup();

    void store.reply(1, 'Thanks, Michael.');

    const post = http.expectOne('/api/messages/1/replies');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({
      author: 'Arthur',
      body: 'Thanks, Michael.',
      sentAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/) as string,
    });
    expect(post.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    http.expectNone('/api/messages/1');

    post.flush(SAVED_REPLY);
    const patch = http.expectOne('/api/messages/1');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ status: 'responded' });
    expect(patch.request.context.get(RESOURCE_VERSION)).toBe(4);
    expect(patch.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    patch.flush({ ...NEW_MESSAGE, status: 'responded', version: 5 });
  });

  it("AC-ACCT-18 keeps the server's reply and message once both requests have succeeded", async () => {
    const { store, http, toasts } = await setup();

    const result = store.reply(1, 'Thanks, Michael.');
    http.expectOne('/api/messages/1/replies').flush(SAVED_REPLY);
    http.expectOne('/api/messages/1').flush({ ...NEW_MESSAGE, status: 'responded', version: 5 });

    expect(await result).toBe(true);
    expect(store.replies().get(1)).toEqual([SAVED_REPLY]);
    expect(store.messages().find((m) => m.id === 1)).toEqual({
      ...NEW_MESSAGE,
      status: 'responded',
      version: 5,
    });
    expect(store.sending().size).toBe(0);
    expect(toasts.toasts()).toHaveLength(1);
    expect(toasts.toasts()[0]).toMatchObject({
      messageKey: 'account.communication.replySent',
      kind: 'success',
    });
  });

  it('AC-ACCT-18 puts everything back with one error toast and sends no patch when the post fails', async () => {
    const { store, http, toasts } = await setup();

    const result = store.reply(1, 'Thanks, Michael.');
    http
      .expectOne('/api/messages/1/replies')
      .flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });

    expect(await result).toBe(false);
    http.expectNone('/api/messages/1');
    expect(store.replies().get(1) ?? []).toEqual([]);
    expect(statusOf(store, 1)).toBe('new');
    expect(store.sending().size).toBe(0);
    expect(toasts.toasts()).toHaveLength(1);
    expect(toasts.toasts()[0]).toMatchObject({
      messageKey: 'account.communication.replyFailed',
      kind: 'error',
    });
  });

  it('AC-ACCT-18 puts the reply and the status back with one error toast when the patch fails', async () => {
    const { store, http, toasts } = await setup();

    const result = store.reply(1, 'Thanks, Michael.');
    http.expectOne('/api/messages/1/replies').flush(SAVED_REPLY);
    http
      .expectOne('/api/messages/1')
      .flush({ error: 'stale' }, { status: 412, statusText: 'Precondition Failed' });

    expect(await result).toBe(false);
    expect(store.replies().get(1) ?? []).toEqual([]);
    expect(statusOf(store, 1)).toBe('new');
    expect(store.messages().find((m) => m.id === 1)?.version).toBe(4);
    expect(store.sending().size).toBe(0);
    expect(toasts.toasts()).toHaveLength(1);
    expect(toasts.toasts()[0]).toMatchObject({ kind: 'error' });
  });

  it('AC-ACCT-18 keeps the open reply forms and their drafts, and closing one asks for the focus on its Reply button', async () => {
    const { store } = await setup();

    store.openReply(1);
    store.setDraft(1, 'Thanks');
    store.openReply(2);

    expect(store.composing()).toEqual(
      new Map([
        [1, 'Thanks'],
        [2, ''],
      ]),
    );

    store.closeReply(1);

    expect(store.composing()).toEqual(new Map([[2, '']]));
    expect(store.focusRequest()).toBe(1);
    store.acknowledgeFocus();
    expect(store.focusRequest()).toBeNull();
  });

  it('AC-ACCT-18 AC-A11Y-08 closes the form, announces the reply with a success toast and asks for the focus once it is sent', async () => {
    const { store, http, toasts } = await setup();
    store.openReply(1);
    store.setDraft(1, 'Thanks, Michael.');

    const result = store.reply(1, 'Thanks, Michael.');
    expect(store.composing().has(1)).toBe(true);
    http.expectOne('/api/messages/1/replies').flush(SAVED_REPLY);
    http.expectOne('/api/messages/1').flush({ ...NEW_MESSAGE, status: 'responded', version: 5 });
    await result;

    expect(store.composing().has(1)).toBe(false);
    expect(store.focusRequest()).toBe(1);
    expect(toasts.toasts().map((toast) => toast.kind)).toEqual(['success']);
  });

  it('AC-ACCT-18 keeps the form open with its draft when the reply fails', async () => {
    const { store, http } = await setup();
    store.openReply(1);
    store.setDraft(1, 'Thanks, Michael.');

    const result = store.reply(1, 'Thanks, Michael.');
    http
      .expectOne('/api/messages/1/replies')
      .flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });
    await result;

    expect(store.composing()).toEqual(new Map([[1, 'Thanks, Michael.']]));
    expect(store.focusRequest()).toBeNull();
  });

  it('AC-ACCT-18 does not report a reply as sent when the store is destroyed while it is on its way', async () => {
    const { http } = await setup();
    // A store of its own, in an injector the test can destroy.
    const scope = createEnvironmentInjector([MessagesStore], TestBed.inject(EnvironmentInjector));
    const store = scope.get(MessagesStore);
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/messages').flush([NEW_MESSAGE]);
    await settle();

    const result = store.reply(1, 'Thanks, Michael.');
    scope.destroy();

    expect(await result).toBe(false);
  });

  it('AC-ACCT-18 a failed reply leaves the message to the server: a reload shows its newer state', async () => {
    const { store, http } = await setup();
    const result = store.reply(1, 'Thanks, Michael.');
    http
      .expectOne('/api/messages/1/replies')
      .flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });
    await result;

    store.reload();
    TestBed.tick();
    http
      .expectOne((r) => r.url === '/api/messages')
      .flush([{ ...NEW_MESSAGE, status: 'read', version: 8 }, OTHER_MESSAGE]);
    await settle();

    expect(store.messages().find((m) => m.id === 1)).toMatchObject({ status: 'read', version: 8 });
  });
});
