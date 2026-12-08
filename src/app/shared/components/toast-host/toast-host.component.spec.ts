import { TestBed } from '@angular/core/testing';
import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { ToastService } from '../../../core/toast/toast.service';
import { provideTestTranslations } from '../../../../testing';
import { ToastHostComponent } from './toast-host.component';

describe('ToastHostComponent', () => {
  async function renderHost() {
    const view = await render(ToastHostComponent, { providers: [provideTestTranslations()] });
    const toasts = TestBed.inject(ToastService);
    return { ...view, toasts };
  }

  it('AC-A11Y-08 info and success toasts sit in an aria-live polite region', async () => {
    const { toasts, fixture } = await renderHost();

    toasts.show('common.toast.notAvailable', 'info');
    toasts.show('common.toast.close', 'success');
    await fixture.whenStable();

    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region.getAttribute('aria-live')).toBe('polite');
    within(region).getByText('Not available in this demo');
    within(region).getByText('Close notification');
  });

  it('AC-A11Y-08 the polite region is in the page before any toast, so the first one is announced', async () => {
    await renderHost();

    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.children).toHaveLength(0);
  });

  it('AC-A11Y-08 an error toast is a role=alert outside the polite region', async () => {
    const { toasts, fixture } = await renderHost();

    toasts.show('common.dataState.error', 'error');
    await fixture.whenStable();

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Something went wrong. Try again.');
    expect(screen.getByRole('region', { name: 'Notifications' }).contains(alert)).toBe(false);
  });

  it('AC-A11Y-08 an info toast is not an alert', async () => {
    const { toasts, fixture } = await renderHost();

    toasts.show('common.toast.notAvailable', 'info');
    await fixture.whenStable();

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('AC-UI-08 the close button, named from the translation file, dismisses its toast', async () => {
    const { toasts, fixture } = await renderHost();
    toasts.show('common.toast.notAvailable', 'info');
    toasts.show('common.dataState.error', 'error');
    await fixture.whenStable();

    const closeButtons = screen.getAllByRole('button', { name: 'Close notification' });
    expect(closeButtons).toHaveLength(2);
    const [first] = closeButtons;
    if (!first) throw new Error('no close button');
    await userEvent.click(first);
    await fixture.whenStable();

    expect(screen.queryByText('Not available in this demo')).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(toasts.toasts()).toHaveLength(1);
  });

  it('AC-UI-08 the toast leaves the page after the 5 s the service waits', async () => {
    vi.useFakeTimers();
    try {
      const { toasts, fixture } = await renderHost();
      toasts.show('common.toast.notAvailable', 'info');
      await fixture.whenStable();
      expect(screen.getByText('Not available in this demo')).toBeTruthy();

      vi.advanceTimersByTime(5000);
      await fixture.whenStable();

      expect(screen.queryByText('Not available in this demo')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
