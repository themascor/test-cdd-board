import { signal } from '@angular/core';
import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import type { Message, Reply } from '@api/index';
import { NetworkStatus } from '@core/network/network-status';
import { provideTestTranslations } from '@testing/index';

import { MessagesStore } from '../../state/messages.store';
import { MessageCard } from './message-card.component';

const NEW_MESSAGE: Message = {
  id: 1,
  accountId: 3,
  subject: 'Policy Renewal - Auto Insurance 5/15/25',
  sender: 'Michael Roberts',
  sentAt: '2025-04-05T15:30:00Z',
  body: "Hello Arthur, I'm reaching out regarding the upcoming auto policy renewal.",
  status: 'new',
  attachments: [
    { name: 'Current_Auto_Policy.pdf', sizeKb: 412 },
    { name: 'Premium_Breakdown.xlsx', sizeKb: 86 },
    { name: 'Coverage_Options.pdf', sizeKb: 238 },
  ],
  version: 1,
};

const RESPONDED_MESSAGE: Message = {
  ...NEW_MESSAGE,
  id: 3,
  subject: 'Fwd: New Submission - BPM Real Estate - EFF 4/1/24',
  sender: 'Joshua Dunmire',
  sentAt: '2025-03-25T13:45:00Z',
  status: 'responded',
  attachments: [],
};

const READ_MESSAGE: Message = {
  ...NEW_MESSAGE,
  id: 4,
  subject: 'New Business: BPM Real Estate Group, LLC',
  sender: 'Isabel Kreller',
  sentAt: '2025-02-28T09:05:00Z',
  status: 'read',
  attachments: [{ name: 'Submission_Letter.pdf', sizeKb: 120 }],
};

/**
 * The part of the messages store a card talks to, with the behaviour the card relies on: forms
 * that open and close, drafts that are kept, a reply that closes its form once it is sent.
 */
function fakeStore(outcome = true) {
  const replies = signal<ReadonlyMap<number, readonly Reply[]>>(new Map());
  const sending = signal<ReadonlySet<number>>(new Set());
  const composing = signal<ReadonlyMap<number, string>>(new Map());
  const focusRequest = signal<number | null>(null);
  const withoutDraft = (id: number) => {
    const next = new Map(composing());
    next.delete(id);
    return next;
  };
  return {
    replies,
    sending,
    composing,
    focusRequest,
    openReply: vi.fn((id: number) => {
      composing.update((all) => new Map(all).set(id, ''));
    }),
    setDraft: vi.fn((id: number, text: string) => {
      composing.update((all) => new Map(all).set(id, text));
    }),
    closeReply: vi.fn((id: number) => {
      composing.set(withoutDraft(id));
      focusRequest.set(id);
    }),
    acknowledgeFocus: vi.fn(() => {
      focusRequest.set(null);
    }),
    reply: vi.fn((id: number, _body: string) => {
      if (outcome) {
        composing.set(withoutDraft(id));
        focusRequest.set(id);
      }
      return Promise.resolve(outcome);
    }),
  };
}

async function renderCard(message: Message, store = fakeStore(), startOnline = true) {
  const online = signal(startOnline);
  const view = await render(MessageCard, {
    inputs: { message },
    providers: [
      provideTestTranslations(),
      { provide: MessagesStore, useValue: store },
      { provide: NetworkStatus, useValue: { online: online.asReadonly() } },
    ],
  });
  return {
    ...view,
    store,
    goOffline: () => {
      online.set(false);
      view.fixture.detectChanges();
    },
  };
}

describe('MessageCard', () => {
  it('AC-ACCT-15 shows a new message with the NEW tag, its subject, "<sender> // <date>" and its body', async () => {
    await renderCard(NEW_MESSAGE);

    expect(screen.getByText('NEW')).toBeTruthy();
    expect(screen.getByRole('heading', { name: NEW_MESSAGE.subject })).toBeTruthy();
    expect(screen.getByText('Michael Roberts // 4/5/2025')).toBeTruthy();
    expect(screen.getByText(NEW_MESSAGE.body)).toBeTruthy();
  });

  it('AC-ACCT-15 shows a responded message with the Responded tag', async () => {
    await renderCard(RESPONDED_MESSAGE);

    expect(screen.getByText('Responded')).toBeTruthy();
    expect(screen.queryByText('NEW')).toBeNull();
    expect(screen.getByText('Joshua Dunmire // 3/25/2025')).toBeTruthy();
  });

  it('AC-ACCT-15 shows a message that was read with no tag', async () => {
    const { container } = await renderCard(READ_MESSAGE);

    expect(screen.queryByText('NEW')).toBeNull();
    expect(screen.queryByText('Responded')).toBeNull();
    expect(container.querySelector('[data-message-tag]')).toBeNull();
    expect(screen.getByRole('heading', { name: READ_MESSAGE.subject })).toBeTruthy();
  });

  it.each([NEW_MESSAGE, RESPONDED_MESSAGE, READ_MESSAGE])(
    'AC-ACCT-15 gives the $status message a Reply button',
    async (message) => {
      await renderCard(message);

      const reply = screen.getByRole('button', { name: `Reply: ${message.subject}` });
      expect(reply.textContent.trim()).toBe('Reply');
    },
  );

  it('AC-ACCT-15 shows an "N attachments" chip for several attachments', async () => {
    await renderCard(NEW_MESSAGE);

    expect(screen.getByRole('button', { name: '3 attachments' })).toBeTruthy();
  });

  it('AC-ACCT-15 shows "1 attachment" for a single attachment', async () => {
    await renderCard(READ_MESSAGE);

    expect(screen.getByRole('button', { name: '1 attachment' })).toBeTruthy();
  });

  it('AC-ACCT-15 shows no attachments chip when there are no attachments', async () => {
    await renderCard(RESPONDED_MESSAGE);

    expect(screen.queryByRole('button', { name: /attachment/ })).toBeNull();
  });

  it('AC-ACCT-15 gives a new message a 2 px primary-strong border that turns primary on hover or focus, and four body lines', async () => {
    await renderCard(NEW_MESSAGE);

    const card = screen.getByRole('article');
    expect(card.classList).toContain('border-2');
    expect(card.classList).toContain('border-primary-strong');
    expect(card.classList).toContain('hover:border-primary');
    expect(card.classList).toContain('focus-within:border-primary');
    expect(screen.getByText(NEW_MESSAGE.body).classList).toContain('line-clamp-4');
  });

  it('AC-ACCT-15 shows another message with no border colour and one body line', async () => {
    await renderCard(RESPONDED_MESSAGE);

    const card = screen.getByRole('article');
    expect(card.classList).not.toContain('border-primary-strong');
    expect(screen.getByText(RESPONDED_MESSAGE.body).classList).toContain('line-clamp-1');
  });

  it('AC-ACCT-17 the attachments chip toggles the list of file names, with aria-expanded', async () => {
    await renderCard(NEW_MESSAGE);
    const chip = screen.getByRole('button', { name: '3 attachments' });

    expect(chip.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Current_Auto_Policy.pdf')).toBeNull();

    await userEvent.click(chip);

    expect(chip.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent.trim())).toEqual([
      'Current_Auto_Policy.pdf',
      'Premium_Breakdown.xlsx',
      'Coverage_Options.pdf',
    ]);
    expect(chip.getAttribute('aria-controls')).toBe(screen.getByRole('list').id);

    await userEvent.click(chip);

    expect(chip.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Current_Auto_Policy.pdf')).toBeNull();
  });
});

describe('MessageCard reply', () => {
  const SENT: Reply = {
    id: 9,
    messageId: NEW_MESSAGE.id,
    author: 'Arthur',
    body: 'Thanks, Michael.\nI will call you.',
    sentAt: '2025-04-06T08:00:00Z',
  };

  function replyButton(): HTMLElement {
    return screen.getByRole('button', { name: `Reply: ${NEW_MESSAGE.subject}` });
  }

  it('AC-ACCT-18 the Reply button opens the reply form under the message and focuses its field', async () => {
    const { store } = await renderCard(NEW_MESSAGE);
    const button = replyButton();

    expect(screen.queryByRole('textbox', { name: 'Your reply' })).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');

    await userEvent.click(button);

    const field = screen.getByRole('textbox', { name: 'Your reply' });
    expect(store.openReply).toHaveBeenCalledExactlyOnceWith(NEW_MESSAGE.id);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(
      document.getElementById(button.getAttribute('aria-controls') ?? '')?.contains(field),
    ).toBe(true);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(field);
    });
  });

  it('AC-ACCT-18 Cancel closes the form and puts the focus back on Reply', async () => {
    await renderCard(NEW_MESSAGE);
    const button = replyButton();
    await userEvent.click(button);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('textbox', { name: 'Your reply' })).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(button);
    });
  });

  it('AC-ACCT-18 sends the typed text through the store and closes the form once it is sent', async () => {
    const { store } = await renderCard(NEW_MESSAGE);
    await userEvent.click(replyButton());

    await userEvent.type(screen.getByRole('textbox', { name: 'Your reply' }), 'Thanks');
    expect(store.setDraft).toHaveBeenLastCalledWith(NEW_MESSAGE.id, 'Thanks');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(store.reply).toHaveBeenCalledExactlyOnceWith(NEW_MESSAGE.id, 'Thanks');
    await vi.waitFor(() => {
      expect(screen.queryByRole('textbox', { name: 'Your reply' })).toBeNull();
    });
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(replyButton());
    });
  });

  it('AC-ACCT-18 keeps the form open with its text when the reply fails', async () => {
    const { store } = await renderCard(NEW_MESSAGE, fakeStore(false));
    await userEvent.click(replyButton());

    await userEvent.type(screen.getByRole('textbox', { name: 'Your reply' }), 'Thanks');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    await vi.waitFor(() => {
      expect(store.reply).toHaveBeenCalledOnce();
    });
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Your reply' }).value).toBe(
      'Thanks',
    );
  });

  it('AC-ACCT-18 a card made while the store has an open form shows it with its draft (the message moved to another group)', async () => {
    const store = fakeStore();
    store.composing.set(new Map([[NEW_MESSAGE.id, 'Thanks, Michael.']]));

    await renderCard(NEW_MESSAGE, store);

    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Your reply' }).value).toBe(
      'Thanks, Michael.',
    );
    expect(replyButton().getAttribute('aria-expanded')).toBe('true');
  });

  it('AC-ACCT-18 a card made after a reply was sent takes the focus to its Reply button', async () => {
    const store = fakeStore();
    store.focusRequest.set(NEW_MESSAGE.id);

    await renderCard(NEW_MESSAGE, store);

    await vi.waitFor(() => {
      expect(document.activeElement).toBe(replyButton());
    });
    expect(store.acknowledgeFocus).toHaveBeenCalled();
  });

  it('AC-ACCT-18 leaves the focus alone when the request is for another message', async () => {
    const store = fakeStore();
    store.focusRequest.set(99);

    await renderCard(NEW_MESSAGE, store);

    expect(document.activeElement).not.toBe(replyButton());
    expect(store.acknowledgeFocus).not.toHaveBeenCalled();
  });

  it("AC-ACCT-18 marks the form busy while the store is sending this message's reply", async () => {
    const store = fakeStore();
    store.composing.set(new Map([[NEW_MESSAGE.id, 'Thanks']]));
    await renderCard(NEW_MESSAGE, store);

    store.sending.set(new Set([NEW_MESSAGE.id]));

    await vi.waitFor(() => {
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Send' }).disabled).toBe(true);
    });
  });

  it("AC-ACCT-18 lists the message's replies beneath it: author, date and text", async () => {
    const store = fakeStore();
    store.replies.set(
      new Map([
        [NEW_MESSAGE.id, [SENT]],
        [RESPONDED_MESSAGE.id, [{ ...SENT, id: 10, body: 'Not for this card' }]],
      ]),
    );
    await renderCard(NEW_MESSAGE, store);

    const list = screen.getByRole('list', { name: 'Replies' });
    const item = within(list).getByRole('listitem');
    expect(item.textContent).toContain('Arthur // 4/6/2025');
    expect(within(item).getByText(/Thanks, Michael\./).textContent).toBe(
      'Thanks, Michael.\nI will call you.',
    );
    expect(screen.queryByText('Not for this card')).toBeNull();
  });

  it('AC-ACCT-18 shows no replies list for a message nobody has replied to', async () => {
    await renderCard(NEW_MESSAGE);

    expect(screen.queryByRole('list', { name: 'Replies' })).toBeNull();
  });
});

describe('MessageCard offline', () => {
  const replyButton = () => screen.getByRole('button', { name: `Reply: ${NEW_MESSAGE.subject}` });

  afterEach(() => {
    document.body.querySelector('.cdk-overlay-container')?.replaceChildren();
  });

  it('AC-PWA-11 offline Reply is aria-disabled and focusable, shows the tooltip and opens no form', async () => {
    const { store } = await renderCard(NEW_MESSAGE, fakeStore(), false);
    const button = replyButton();
    expect(button.getAttribute('aria-disabled')).toBe('true');

    await userEvent.click(button);
    expect(store.openReply).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox', { name: 'Your reply' })).toBeNull();

    button.focus();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip.textContent.trim()).toBe("You're offline. Reconnect to make changes.");
    expect(button.getAttribute('aria-describedby')).toBe(tooltip.id);
  });

  it('AC-PWA-11 AC-PWA-09 a reply form that is open when the connection drops stays open with Send disabled and sends nothing', async () => {
    const { store, goOffline } = await renderCard(NEW_MESSAGE);
    await userEvent.click(replyButton());
    await userEvent.type(screen.getByRole('textbox', { name: 'Your reply' }), 'Thanks');

    goOffline();

    const send = screen.getByRole('button', { name: 'Send' });
    expect(send.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(send);
    expect(store.reply).not.toHaveBeenCalled();
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Your reply' }).value).toBe(
      'Thanks',
    );
    expect(replyButton().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole('button', { name: 'Cancel' }).getAttribute('aria-disabled')).toBeNull();
  });
});
