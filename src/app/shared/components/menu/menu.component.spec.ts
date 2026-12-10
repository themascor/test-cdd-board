import { signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { fireEvent, render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { NetworkStatus } from '@core/network/network-status';
import { provideTestTranslations } from '@testing/index';

import { MenuComponent } from './menu.component';
import type { MenuItem } from './models/menu.model';

const ITEMS: readonly MenuItem[] = [
  { id: 'open', labelKey: 'test.menu.open' },
  { id: 'edit', labelKey: 'test.menu.edit' },
  { id: 'archive', labelKey: 'test.menu.archive', disabled: true },
];

/**
 * Presses a key on the focused element. The CDK reads the legacy `keyCode`, which user-event
 * leaves at 0 in jsdom, so the arrow keys and Escape go through `fireEvent` with it set.
 */
function press(key: 'ArrowDown' | 'ArrowUp' | 'Escape'): void {
  const keyCodes = { ArrowDown: 40, ArrowUp: 38, Escape: 27 };
  fireEvent.keyDown(document.activeElement ?? document.body, { key, keyCode: keyCodes[key] });
}

async function renderMenu() {
  const chosen = vi.fn();
  const view = await render(
    `<button type="button">Before</button>
     <app-menu [items]="items" triggerLabelKey="test.menu.trigger" (chosen)="chosen($event)">Actions</app-menu>`,
    {
      imports: [MenuComponent],
      providers: [provideTestTranslations()],
      componentProperties: { items: ITEMS, chosen },
    },
  );
  const translate = view.fixture.debugElement.injector.get(TranslateService);
  translate.set('test.menu.trigger', 'Actions for Acme');
  translate.set('test.menu.open', 'Open account');
  translate.set('test.menu.edit', 'Edit');
  translate.set('test.menu.archive', 'Archive');
  return {
    ...view,
    chosen,
    trigger: await screen.findByRole('button', { name: 'Actions for Acme' }),
  };
}

describe('MenuComponent', () => {
  it('AC-A11Y-06 the button announces a menu popup and opens a role=menu of menuitems', async () => {
    const { trigger } = await renderMenu();
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('menu')).toBeNull();

    await userEvent.click(trigger);

    const menu = await screen.findByRole('menu', { name: 'Actions for Acme' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const items = screen.getAllByRole('menuitem');
    expect(items.map((item) => item.textContent.trim())).toEqual([
      'Open account',
      'Edit',
      'Archive',
    ]);
    expect(menu.contains(items[0] ?? null)).toBe(true);
  });

  it('AC-A11Y-06 ArrowDown and ArrowUp move between the items, skipping none that are enabled', async () => {
    const { trigger } = await renderMenu();
    trigger.focus();

    await userEvent.keyboard('{Enter}');
    await screen.findByRole('menu');
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Open account' }));

    press('ArrowDown');
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Edit' }));

    press('ArrowUp');
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Open account' }));
  });

  it('AC-A11Y-06 Escape closes the menu and returns focus to its button', async () => {
    const { trigger } = await renderMenu();
    await userEvent.click(trigger);
    await screen.findByRole('menu');

    press('Escape');

    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('AC-A11Y-06 choosing an item emits it, closes the menu and returns focus to the button', async () => {
    const { trigger, chosen } = await renderMenu();
    await userEvent.click(trigger);

    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));

    expect(chosen).toHaveBeenCalledExactlyOnceWith({ id: 'edit', labelKey: 'test.menu.edit' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('AC-A11Y-06 Enter on the focused item chooses it', async () => {
    const { trigger, chosen } = await renderMenu();
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('menu');

    await userEvent.keyboard('{Enter}');

    expect(chosen).toHaveBeenCalledExactlyOnceWith({ id: 'open', labelKey: 'test.menu.open' });
    expect(document.activeElement).toBe(trigger);
  });

  it('AC-A11Y-06 a disabled item can not be chosen', async () => {
    const { trigger, chosen } = await renderMenu();
    await userEvent.click(trigger);

    const archive = await screen.findByRole('menuitem', { name: 'Archive' });
    expect(archive.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(archive);

    expect(chosen).not.toHaveBeenCalled();
  });

  it('AC-UI-02 the menu is a CDK overlay outside the component, not inline markup', async () => {
    const { trigger, container } = await renderMenu();
    await userEvent.click(trigger);

    const menu = await screen.findByRole('menu');
    expect(container.contains(menu)).toBe(false);
    expect(menu.closest('.cdk-overlay-container')).not.toBeNull();
  });
});

describe('MenuComponent offline items', () => {
  afterEach(() => {
    document.body.querySelector('.cdk-overlay-container')?.replaceChildren();
  });

  async function renderOfflineMenu(startOnline: boolean) {
    const online = signal(startOnline);
    const chosen = vi.fn();
    const view = await render(
      `<app-menu [items]="items" [offlineDisabledIds]="['edit']" triggerLabelKey="test.menu.trigger" (chosen)="chosen($event)">Actions</app-menu>`,
      {
        imports: [MenuComponent],
        providers: [
          provideTestTranslations(),
          { provide: NetworkStatus, useValue: { online: online.asReadonly() } },
        ],
        componentProperties: { items: ITEMS.slice(0, 2), chosen },
      },
    );
    const translate = view.fixture.debugElement.injector.get(TranslateService);
    translate.set('test.menu.trigger', 'Actions for Acme');
    translate.set('test.menu.open', 'Open account');
    translate.set('test.menu.edit', 'Edit');
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Acme' }));
    return {
      chosen,
      goOnline: () => {
        online.set(true);
        view.fixture.detectChanges();
      },
    };
  }

  it('AC-PWA-11 offline a listed item is aria-disabled, can not be chosen and keeps the menu open', async () => {
    const { chosen } = await renderOfflineMenu(false);

    const edit = await screen.findByRole('menuitem', { name: 'Edit' });
    expect(edit.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(edit);

    expect(chosen).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).not.toBeNull();
  });

  it('AC-PWA-11 offline an item that is not listed still works', async () => {
    const { chosen } = await renderOfflineMenu(false);

    const open = await screen.findByRole('menuitem', { name: 'Open account' });
    expect(open.getAttribute('aria-disabled')).toBeNull();
    await userEvent.click(open);

    expect(chosen).toHaveBeenCalledExactlyOnceWith({ id: 'open', labelKey: 'test.menu.open' });
  });

  it('AC-PWA-11 offline a listed item is focusable and explains itself in a tooltip on focus', async () => {
    await renderOfflineMenu(false);
    const edit = await screen.findByRole('menuitem', { name: 'Edit' });

    edit.focus();

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip.textContent.trim()).toBe("You're offline. Reconnect to make changes.");
    expect(edit.getAttribute('aria-describedby')).toBe(tooltip.id);
  });

  it('AC-PWA-11 online a listed item works as before, and offline it comes back to life when the connection returns', async () => {
    const { chosen, goOnline } = await renderOfflineMenu(false);
    const edit = await screen.findByRole('menuitem', { name: 'Edit' });
    expect(edit.getAttribute('aria-disabled')).toBe('true');

    goOnline();
    expect(edit.getAttribute('aria-disabled')).toBeNull();
    await userEvent.click(edit);

    expect(chosen).toHaveBeenCalledExactlyOnceWith({ id: 'edit', labelKey: 'test.menu.edit' });
  });
});
