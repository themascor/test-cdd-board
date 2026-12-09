import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { ToastService } from '../../../../shared/components/toast/toast.service';
import { provideTestTranslations } from '../../../../../testing';
import { QuickActions } from './quick-actions.component';

async function renderCard() {
  const show = vi.fn<ToastService['show']>().mockReturnValue(1);
  const view = await render(QuickActions, {
    providers: [provideTestTranslations(), { provide: ToastService, useValue: { show } }],
  });
  return { ...view, show };
}

describe('QuickActions', () => {
  it('AC-DASH-08 shows the four buttons in order under the title', async () => {
    await renderCard();

    expect(screen.getByRole('heading', { name: 'Quick actions' })).toBeTruthy();
    expect(screen.getAllByRole('button').map((button) => button.textContent.trim())).toEqual([
      'New Submission',
      'Quote Builder',
      'Risk Models',
      'Documents Upload',
    ]);
  });

  it.each(['New Submission', 'Quote Builder', 'Risk Models', 'Documents Upload'])(
    'AC-DASH-08 the %s button shows the info toast "Not available in this demo"',
    async (name) => {
      const { show } = await renderCard();

      await userEvent.click(screen.getByRole('button', { name }));

      expect(show).toHaveBeenCalledExactlyOnceWith('common.toast.notAvailable', 'info');
    },
  );
});
