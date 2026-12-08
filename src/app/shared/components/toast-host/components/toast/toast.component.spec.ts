import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import type { Toast } from '../../../../../core/toast/models/toast.model';
import { provideTestTranslations } from '../../../../../../testing';
import { ToastComponent } from './toast.component';

async function renderToast(toast: Toast) {
  const dismissed = vi.fn();
  const view = await render(ToastComponent, {
    inputs: { toast },
    on: { dismissed },
    providers: [provideTestTranslations()],
  });
  return { ...view, dismissed, host: view.fixture.nativeElement as HTMLElement };
}

describe('ToastComponent', () => {
  it('AC-A11Y-08 an error toast is a role=alert', async () => {
    await renderToast({ id: 1, messageKey: 'common.dataState.error', kind: 'error' });

    expect(screen.getByRole('alert').textContent).toContain('Something went wrong. Try again.');
  });

  it.each(['info', 'success'] as const)(
    'AC-A11Y-08 an %s toast has no role of its own, so the polite region around it announces it',
    async (kind) => {
      const { host } = await renderToast({ id: 1, messageKey: 'common.toast.notAvailable', kind });

      expect(host.hasAttribute('role')).toBe(false);
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('AC-I18N-01 AC-UI-08 shows the translation of its message key', async () => {
    await renderToast({ id: 1, messageKey: 'common.toast.notAvailable', kind: 'info' });

    screen.getByText('Not available in this demo');
  });

  it('AC-A11Y-03 AC-UI-08 the close button is named from the translation file and emits dismissed', async () => {
    const { dismissed } = await renderToast({
      id: 1,
      messageKey: 'common.toast.notAvailable',
      kind: 'info',
    });
    expect(dismissed).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Close notification' }));

    expect(dismissed).toHaveBeenCalledTimes(1);
  });
});
