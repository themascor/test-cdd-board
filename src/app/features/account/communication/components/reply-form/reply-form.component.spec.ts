import { signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { NetworkStatus } from '@core/network/network-status';
import { provideTestTranslations } from '@testing/index';

import { ReplyForm } from './reply-form.component';

async function renderForm(draft = '', startOnline = true) {
  const online = signal(startOnline);
  const draftChange = vi.fn();
  const submitted = vi.fn();
  const cancelled = vi.fn();
  const view = await render(ReplyForm, {
    inputs: { draft, sending: false },
    on: { draftChange, submitted, cancelled },
    providers: [
      provideTestTranslations(),
      { provide: NetworkStatus, useValue: { online: online.asReadonly() } },
    ],
  });
  return {
    ...view,
    user: userEvent.setup(),
    draftChange,
    submitted,
    cancelled,
    goOffline: () => {
      online.set(false);
      view.fixture.detectChanges();
    },
  };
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

  it('AC-ACCT-18 hands the text over when Send is pressed', async () => {
    const { user, submitted } = await renderForm();

    await user.type(textbox(), 'Thanks, Michael.');
    await user.click(sendButton());

    expect(submitted).toHaveBeenCalledExactlyOnceWith('Thanks, Michael.');
  });

  it('AC-ACCT-18 reports the text as it is typed, so that it can be kept', async () => {
    const { user, draftChange } = await renderForm();

    await user.type(textbox(), 'Hi');

    expect(draftChange.mock.calls).toEqual([['H'], ['Hi']]);
  });

  it('AC-ACCT-18 opens with the draft it is given, ready to send', async () => {
    const { draftChange } = await renderForm('Thanks, Michael.');

    expect(textbox().value).toBe('Thanks, Michael.');
    expect(sendButton().disabled).toBe(false);
    expect(draftChange).not.toHaveBeenCalled();
  });

  it('AC-ACCT-18 disables Send and Cancel and marks the form busy while the reply is being sent', async () => {
    const { fixture, container } = await renderForm('Thanks');
    expect(sendButton().disabled).toBe(false);

    fixture.componentRef.setInput('sending', true);
    fixture.detectChanges();

    expect(sendButton().disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).disabled).toBe(true);
    expect(container.querySelector('form')?.getAttribute('aria-busy')).toBe('true');
  });

  it('AC-ACCT-18 reports Cancel', async () => {
    const { user, cancelled } = await renderForm();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(cancelled).toHaveBeenCalledOnce();
  });
});

describe('ReplyForm offline', () => {
  afterEach(() => {
    document.body.querySelector('.cdk-overlay-container')?.replaceChildren();
  });

  it('AC-PWA-11 offline Send of a typed reply is aria-disabled and focusable, shows the tooltip and sends nothing', async () => {
    const { submitted, user } = await renderForm('Thanks', false);

    expect(sendButton().getAttribute('aria-disabled')).toBe('true');
    expect(sendButton().disabled).toBe(false);
    await user.click(sendButton());
    expect(submitted).not.toHaveBeenCalled();

    sendButton().focus();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip.textContent.trim()).toBe("You're offline. Reconnect to make changes.");
    expect(sendButton().getAttribute('aria-describedby')).toBe(tooltip.id);
  });

  it('AC-PWA-11 online Send works, and going offline disables it at once', async () => {
    const { submitted, user, goOffline } = await renderForm('Thanks');
    expect(sendButton().getAttribute('aria-disabled')).toBeNull();
    await user.click(sendButton());
    expect(submitted).toHaveBeenCalledTimes(1);

    goOffline();
    await user.click(sendButton());

    expect(sendButton().getAttribute('aria-disabled')).toBe('true');
    expect(submitted).toHaveBeenCalledTimes(1);
  });
});
