import { Component, signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { NetworkStatus } from '@core/network/network-status';
import { provideTestTranslations } from '@testing/index';

import { OfflineDisabledDirective } from './offline-disabled.directive';

const TOOLTIP_TEXT = "You're offline. Reconnect to make changes.";

@Component({
  imports: [OfflineDisabledDirective],
  template: `
    <button
      type="button"
      appOfflineDisabled
      (click)="clicks.set(clicks() + 1)"
      [textContent]="'Save'"
    ></button>
    <button type="button" [textContent]="'Other'"></button>
    <button
      type="button"
      appOfflineDisabled
      aria-describedby="hint"
      [textContent]="'Hinted'"
    ></button>
    <output data-testid="clicks">{{ clicks() }}</output>
  `,
})
class HostStub {
  protected readonly clicks = signal(0);
}

async function renderButton(startOnline: boolean) {
  const online = signal(startOnline);
  const view = await render(HostStub, {
    providers: [{ provide: NetworkStatus, useValue: { online } }, provideTestTranslations()],
  });
  const user = userEvent.setup();
  const button = screen.getByRole('button', { name: 'Save' });
  const clicks = (): string => screen.getByTestId('clicks').textContent;
  const setOnline = (value: boolean): void => {
    online.set(value);
    view.fixture.detectChanges();
  };
  return { button, clicks, setOnline, user };
}

describe('OfflineDisabledDirective', () => {
  afterEach(() => {
    document.body.querySelector('.cdk-overlay-container')?.replaceChildren();
  });

  it('AC-PWA-11 online it leaves the button alone: enabled, working and with no tooltip', async () => {
    const { button, clicks, user } = await renderButton(true);

    expect(button.getAttribute('aria-disabled')).toBeNull();
    await user.hover(button);
    await user.click(button);
    expect(clicks()).toBe('1');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('AC-PWA-11 offline the button is aria-disabled but still focusable', async () => {
    const { button, user } = await renderButton(false);

    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.hasAttribute('disabled')).toBe(false);
    await user.tab();
    expect(document.activeElement).toBe(button);
  });

  it('AC-PWA-11 offline a click sends nothing', async () => {
    const { button, clicks, user } = await renderButton(false);

    await user.click(button);
    expect(clicks()).toBe('0');
  });

  it('AC-PWA-11 offline Enter and Space send nothing', async () => {
    const { button, clicks, user } = await renderButton(false);

    button.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(clicks()).toBe('0');
  });

  it('AC-PWA-11 offline the tooltip shows on hover, linked by aria-describedby, and goes on leave', async () => {
    const { button, user } = await renderButton(false);

    await user.hover(button);
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.textContent.trim()).toBe(TOOLTIP_TEXT);
    expect(button.getAttribute('aria-describedby')).toBe(tooltip.id);

    await user.unhover(button);
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(button.getAttribute('aria-describedby')).toBeNull();
  });

  it('AC-PWA-11 offline the tooltip shows on focus, linked by aria-describedby, and goes on blur', async () => {
    const { button, user } = await renderButton(false);

    await user.tab();
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.textContent.trim()).toBe(TOOLTIP_TEXT);
    expect(button.getAttribute('aria-describedby')).toBe(tooltip.id);

    await user.tab();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('AC-PWA-11 Escape closes the tooltip while the button keeps focus', async () => {
    const { button, user } = await renderButton(false);

    await user.tab();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('AC-PWA-11 the button is enabled again when the connection comes back, and its open tooltip goes', async () => {
    const { button, clicks, setOnline, user } = await renderButton(false);

    await user.hover(button);
    setOnline(true);
    expect(button.getAttribute('aria-disabled')).toBeNull();
    expect(screen.queryByRole('tooltip')).toBeNull();
    await user.click(button);
    expect(clicks()).toBe('1');
  });

  it('AC-PWA-11 the button is disabled when the connection drops', async () => {
    const { button, clicks, setOnline, user } = await renderButton(true);

    setOnline(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    await user.click(button);
    expect(clicks()).toBe('0');
  });

  it('AC-PWA-11 the tooltip shows again after Escape once focus has left and come back', async () => {
    const { user } = await renderButton(false);

    await user.tab();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
    await user.tab();
    await user.tab({ shift: true });
    expect(screen.getByRole('tooltip')).toBeTruthy();
  });

  it('AC-PWA-11 keeps the aria-describedby the button already has, and adds the tooltip to it', async () => {
    await renderButton(false);
    const hinted = screen.getByRole('button', { name: 'Hinted' });
    const user = userEvent.setup();
    expect(hinted.getAttribute('aria-describedby')).toBe('hint');

    await user.hover(hinted);
    const tooltip = screen.getByRole('tooltip');
    expect(hinted.getAttribute('aria-describedby')).toBe(`hint ${tooltip.id}`);

    await user.unhover(hinted);
    expect(hinted.getAttribute('aria-describedby')).toBe('hint');
  });
});
