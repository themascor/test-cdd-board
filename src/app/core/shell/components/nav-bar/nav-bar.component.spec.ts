import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterOutlet } from '@angular/router';
import { render, screen } from '@testing-library/angular';

import { of } from 'rxjs';

import { IconFiles } from '../../../../shared/components/icon/icon-files.service';
import { provideTestTranslations } from '../../../../../testing';
import { NavBarComponent } from './nav-bar.component';

@Component({ template: '' })
class BlankPage {}

const TAB_NAMES = [
  'Dashboard',
  'Accounts',
  'Brokers',
  'Submissions',
  'Organizations',
  'Goals & Rules',
  'Admin',
] as const;

async function renderNavAt(url: string) {
  const view = await render('<app-nav-bar /><router-outlet />', {
    imports: [NavBarComponent, RouterOutlet],
    routes: [
      { path: 'dashboard', component: BlankPage },
      { path: 'accounts/:id', component: BlankPage },
      { path: ':section', component: BlankPage },
    ],
    providers: [
      // The icon files are served by the dev server; the nav only needs an icon to be drawn.
      { provide: IconFiles, useValue: { load: () => of('<svg></svg>') } },
      provideTestTranslations(),
    ],
  });
  await view.navigate(url);
  return view;
}

/** The names of the tabs marked as the current page. */
function currentTabs(): string[] {
  return screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent.trim());
}

describe('NavBarComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('AC-SHELL-04 shows a link with an icon for each of the seven sections, in order', async () => {
    await renderNavAt('/dashboard');
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.textContent.trim())).toEqual([...TAB_NAMES]);
    for (const link of links) {
      expect(link.querySelector('app-icon'), `${link.textContent} has an icon`).not.toBeNull();
    }
  });

  it('AC-SHELL-04 is a navigation landmark', async () => {
    await renderNavAt('/dashboard');
    screen.getByRole('navigation', { name: 'Main navigation' });
  });

  it('AC-SHELL-04 marks Dashboard as current on /dashboard, and only Dashboard', async () => {
    await renderNavAt('/dashboard');
    expect(currentTabs()).toEqual(['Dashboard']);
  });

  it('AC-SHELL-04 marks Accounts as current on /accounts/:id, and only Accounts', async () => {
    await renderNavAt('/accounts/7');
    expect(currentTabs()).toEqual(['Accounts']);
  });

  it('AC-SHELL-04 the Accounts link goes to My accounts on the Dashboard', async () => {
    await renderNavAt('/accounts/7');
    expect(screen.getByRole('link', { name: 'Accounts' }).getAttribute('href')).toBe(
      '/dashboard#my-accounts',
    );
  });

  it.each([
    ['/brokers', 'Brokers'],
    ['/submissions', 'Submissions'],
    ['/organizations', 'Organizations'],
    ['/goals-rules', 'Goals & Rules'],
    ['/admin', 'Admin'],
  ])('AC-SHELL-06 marks %s tab %s as current', async (url, name) => {
    await renderNavAt(url);
    expect(currentTabs()).toEqual([name]);
  });

  it('AC-SHELL-04 moves the mark when the page changes', async () => {
    const { navigate } = await renderNavAt('/dashboard');
    await navigate('/admin');
    expect(currentTabs()).toEqual(['Admin']);
  });
});
