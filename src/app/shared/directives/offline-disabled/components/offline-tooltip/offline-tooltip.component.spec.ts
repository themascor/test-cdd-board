import { render, screen } from '@testing-library/angular';

import { provideTestTranslations } from '@testing/index';

import { OfflineTooltipComponent } from './offline-tooltip.component';

describe('OfflineTooltipComponent', () => {
  it('AC-PWA-11 is a tooltip with the id it is given and the offline text', async () => {
    await render(OfflineTooltipComponent, {
      inputs: { tooltipId: 'offline-tip' },
      providers: [provideTestTranslations()],
    });

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.id).toBe('offline-tip');
    expect(tooltip.textContent.trim()).toBe("You're offline. Reconnect to make changes.");
  });
});
