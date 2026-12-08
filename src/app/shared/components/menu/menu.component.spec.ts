import { TranslateService } from '@ngx-translate/core';
import { fireEvent, render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { provideTestTranslations } from '../../../../testing';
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
