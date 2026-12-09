import { signal } from '@angular/core';
import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { provideTestTranslations } from '../../../../../testing';
import type { Message, Reply } from '../../../../api/generated';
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

/** The part of the messages store a card talks to: the replies sent, the ones in flight and the sender. */
function fakeStore(outcome = true) {
  const replies = signal<ReadonlyMap<number, readonly Reply[]>>(new Map());
  const sending = signal<ReadonlySet<number>>(new Set());
  const reply = vi.fn((_id: number, _body: string) => Promise.resolve(outcome));
  return { replies, sending, reply };
}

async function renderCard(message: Message, store = fakeStore()) {
  const view = await render(MessageCard, {
    inputs: { message },
    providers: [provideTestTranslations(), { provide: MessagesStore, useValue: store }],
  });
  return { ...view, store };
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

  it('AC-ACCT-18 the Reply button opens the reply form under the message and focuses its field', async () => {
    await renderCard(NEW_MESSAGE);
    const button = screen.getByRole('button', { name: `Reply: ${NEW_MESSAGE.subject}` });

    expect(screen.queryByRole('textbox', { name: 'Your reply' })).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');

    await userEvent.click(button);

    const field = screen.getByRole('textbox', { name: 'Your reply' });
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
    const button = screen.getByRole('button', { name: `Reply: ${NEW_MESSAGE.subject}` });
    await userEvent.click(button);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('textbox', { name: 'Your reply' })).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(button);
    });
  });

  it('AC-ACCT-18 AC-A11Y-08 a sent reply closes the form and is announced in a polite status region', async () => {
    const { store } = await renderCard(NEW_MESSAGE);
    await userEvent.click(screen.getByRole('button', { name: `Reply: ${NEW_MESSAGE.subject}` }));
    const status = screen.getByRole('status');
    expect(status.textContent.trim()).toBe('');

    await userEvent.type(screen.getByRole('textbox', { name: 'Your reply' }), 'Thanks');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(store.reply).toHaveBeenCalledExactlyOnceWith(NEW_MESSAGE.id, 'Thanks');
    await vi.waitFor(() => {
      expect(screen.queryByRole('textbox', { name: 'Your reply' })).toBeNull();
    });
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent.trim()).toBe('Reply sent.');
  });

  it('AC-ACCT-18 keeps the form open with its text when the reply fails', async () => {
    const { store } = await renderCard(NEW_MESSAGE, fakeStore(false));
    await userEvent.click(screen.getByRole('button', { name: `Reply: ${NEW_MESSAGE.subject}` }));

    await userEvent.type(screen.getByRole('textbox', { name: 'Your reply' }), 'Thanks');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    await vi.waitFor(() => {
      expect(store.reply).toHaveBeenCalledOnce();
    });
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Your reply' }).value).toBe(
      'Thanks',
    );
    expect(screen.getByRole('status').textContent.trim()).toBe('');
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
