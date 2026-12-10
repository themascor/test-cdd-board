import { signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';

import { NetworkStatus } from '@core/network/network-status';
import { provideTestTranslations } from '@testing/index';

import { OfflineBannerComponent } from './offline-banner.component';

const BANNER_TEXT = "You're offline: showing the last loaded data";

async function renderBanner(startOnline: boolean) {
  const online = signal(startOnline);
  const view = await render(OfflineBannerComponent, {
    providers: [{ provide: NetworkStatus, useValue: { online } }, provideTestTranslations()],
  });
  return { view, online };
}

describe('OfflineBannerComponent', () => {
  it("AC-PWA-10 isn't rendered while online", async () => {
    await renderBanner(true);
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(BANNER_TEXT)).toBeNull();
  });

  it('AC-PWA-10 reads the offline message in a status region while offline', async () => {
    await renderBanner(false);
    const status = screen.getByRole('status');
    expect(status.textContent.trim()).toBe(BANNER_TEXT);
  });

  it('AC-PWA-10 appears when the connection drops and goes when it comes back', async () => {
    const { view, online } = await renderBanner(true);

    online.set(false);
    view.fixture.detectChanges();
    expect(screen.getByRole('status')).toBeTruthy();

    online.set(true);
    view.fixture.detectChanges();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
