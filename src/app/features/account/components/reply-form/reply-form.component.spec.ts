import { signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { provideTestTranslations } from '../../../../../testing';
import { MessagesStore } from '../../state/messages.store';
import { ReplyForm } from './reply-form.component';

const MESSAGE_ID = 7;

async function renderForm(outcome = true) {
  const sending = signal<ReadonlySet<number>>(new Set());
  const reply = vi.fn((_id: number, _body: string) => Promise.resolve(outcome));
  const sent = vi.fn();
  const cancelled = vi.fn();
  const view = await render(ReplyForm, {
    inputs: { messageId: MESSAGE_ID },
    on: { sent, cancelled },
    providers: [
      provideTestTranslations(),
      { provide: MessagesStore, useValue: { sending, reply } },
    ],
  });
  return { ...view, user: userEvent.setup(), sending, reply, sent, cancelled };
}

function textbox(): HTMLTextAreaElement {
  return screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Your reply' });
}

function sendButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>('button', { name: 'Send' });
}

describe('ReplyForm', () => {
  it('AC-ACCT-18 AC-A11Y-04 has a labelled message field, and Send is disabled until it has text', async () => {
    const { user } = await renderForm();

    expect(sendButton().disabled).toBe(true);
    await user.type(textbox(), 'Thanks');
    expect(sendButton().disabled).toBe(false);
  });

  it('AC-ACCT-18 AC-UI-07 asks for the message text once the field has been left empty', async () => {
    const { user } = await renderForm();

    expect(screen.queryByText('Enter a message.')).toBeNull();
    await user.click(textbox());
    await user.tab();

    expect(screen.getByText('Enter a message.')).toBeTruthy();
    expect(textbox().getAttribute('aria-invalid')).toBe('true');
    expect(sendButton().disabled).toBe(true);
  });

  it('AC-ACCT-18 does not take a message of spaces only', async () => {
    const { user } = await renderForm();

    await user.type(textbox(), '   ');

    expect(sendButton().disabled).toBe(true);
  });

  it('AC-ACCT-18 takes 2000 characters and refuses 2001, with a message', async () => {
    const { user } = await renderForm();

    await user.click(textbox());
    await user.paste('a'.repeat(2000));
    expect(sendButton().disabled).toBe(false);

    await user.paste('a');
    await user.tab();
    expect(sendButton().disabled).toBe(true);
    expect(screen.getByText('Use at most 2000 characters.')).toBeTruthy();
  });

  it('AC-ACCT-18 sends the text through the messages store and reports it sent', async () => {
    const { user, reply, sent } = await renderForm();

    await user.type(textbox(), 'Thanks, Michael.');
    await user.click(sendButton());

    expect(reply).toHaveBeenCalledExactlyOnceWith(MESSAGE_ID, 'Thanks, Michael.');
    await vi.waitFor(() => {
      expect(sent).toHaveBeenCalledOnce();
    });
  });

  it('AC-ACCT-18 keeps the text and reports nothing sent when the reply fails', async () => {
    const { user, reply, sent } = await renderForm(false);

    await user.type(textbox(), 'Thanks, Michael.');
    await user.click(sendButton());

    await vi.waitFor(() => {
      expect(reply).toHaveBeenCalledOnce();
    });
    expect(sent).not.toHaveBeenCalled();
    expect(textbox().value).toBe('Thanks, Michael.');
    expect(sendButton().disabled).toBe(false);
  });

  it('AC-ACCT-18 disables Send and marks the form busy while the reply is being sent', async () => {
    const { user, sending, container } = await renderForm();
    await user.type(textbox(), 'Thanks');

    sending.set(new Set([MESSAGE_ID]));
    await vi.waitFor(() => {
      expect(sendButton().disabled).toBe(true);
    });
    expect(container.querySelector('form')?.getAttribute('aria-busy')).toBe('true');

    sending.set(new Set([99]));
    await vi.waitFor(() => {
      expect(sendButton().disabled).toBe(false);
    });
  });

  it('AC-ACCT-18 reports Cancel', async () => {
    const { user, cancelled } = await renderForm();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(cancelled).toHaveBeenCalledOnce();
  });
});
