import { Component, signal } from '@angular/core';
import { SwUpdate, type VersionEvent } from '@angular/service-worker';
import { render, screen, within } from '@testing-library/angular';
import { of, Subject } from 'rxjs';

import { NetworkStatus } from '@core/network/network-status';
import { IconFiles } from '@shared/components/icon/icon-files.service';
import { provideTestTranslations } from '@testing/index';

import { ShellComponent } from './shell.component';

const BANNER_TEXT = "You're offline: showing the last loaded data";

@Component({ template: '<h1 [textContent]="title"></h1>' })
class PageStub {
  protected readonly title = 'Page title';
}

async function renderShell(online = true, versionUpdates = new Subject<VersionEvent>()) {
  const view = await render(ShellComponent, {
    routes: [{ path: 'page', component: PageStub }],
    providers: [
      { provide: IconFiles, useValue: { load: () => of('<svg></svg>') } },
      { provide: NetworkStatus, useValue: { online: signal(online) } },
      { provide: SwUpdate, useValue: { isEnabled: true, versionUpdates } },
      provideTestTranslations(),
    ],
  });
  await view.navigate('/page');
  return view;
}

describe('ShellComponent', () => {
  it('AC-A11Y-01 has a header, a nav and a main landmark, once each', async () => {
    await renderShell();
    expect(screen.getAllByRole('banner')).toHaveLength(1);
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
    expect(screen.getAllByRole('main')).toHaveLength(1);
  });

  it('AC-A11Y-01 lays the landmarks out in order: header, nav, main', async () => {
    await renderShell();
    const header = screen.getByRole('banner');
    const nav = screen.getByRole('navigation');
    const main = screen.getByRole('main');
    const follows = (a: Node, b: Node): boolean =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(header, nav)).toBe(true);
    expect(follows(nav, main)).toBe(true);
  });

  it('AC-A11Y-01 shows the routed page inside main, with its own h1', async () => {
    await renderShell();
    const main = screen.getByRole('main');
    within(main).getByRole('heading', { level: 1, name: 'Page title' });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('AC-A11Y-01 leaves the toasts outside main, in their live region', async () => {
    await renderShell();
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(screen.getByRole('main').contains(region)).toBe(false);
  });

  it('AC-PWA-10 shows the offline banner below the nav and above main while offline', async () => {
    await renderShell(false);
    const banner = screen.getByText(BANNER_TEXT);
    const follows = (a: Node, b: Node): boolean =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(screen.getByRole('navigation'), banner)).toBe(true);
    expect(follows(banner, screen.getByRole('main'))).toBe(true);
  });

  it('AC-PWA-10 renders no banner in the shell while online', async () => {
    await renderShell(true);
    expect(screen.queryByText(BANNER_TEXT)).toBeNull();
  });

  it('AC-PWA-12 shows the new-version prompt with the toasts, outside main, once a version is ready', async () => {
    const versionUpdates = new Subject<VersionEvent>();
    const view = await renderShell(true, versionUpdates);
    expect(screen.queryByText('A new version is available')).toBeNull();

    versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'old' },
      latestVersion: { hash: 'new' },
    });
    view.fixture.detectChanges();

    const prompt = screen.getByText('A new version is available');
    const stack = screen.getByRole('region', { name: 'Notifications' }).parentElement;
    expect(stack?.contains(prompt)).toBe(true);
    expect(screen.getByRole('main').contains(prompt)).toBe(false);
  });
});
