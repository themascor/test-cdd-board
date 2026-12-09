import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { provideTestTranslations } from '../../../../../testing';
import type { Message } from '../../../../api/generated';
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

async function renderCard(message: Message) {
  return render(MessageCard, {
    inputs: { message },
    providers: [provideTestTranslations()],
  });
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
