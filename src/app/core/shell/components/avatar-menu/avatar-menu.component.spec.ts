import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { ROLE_STORAGE_KEY } from '../../../auth/auth.constants';
import { ROLE_STORAGE } from '../../../auth/auth.tokens';
import type { RoleStorage } from '../../../auth/models/role.model';
import { RoleStore } from '../../../auth/role.store';
import { provideTestTranslations } from '../../../../../testing';
import { AvatarMenuComponent } from './avatar-menu.component';

/** A `localStorage` stand-in that remembers what it holds and lets a test read it back. */
class FakeStorage implements RoleStorage {
  readonly items = new Map<string, string>();

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

async function renderAvatar(storage = new FakeStorage()) {
  await render(AvatarMenuComponent, {
    inputs: { initials: 'AR' },
    providers: [{ provide: ROLE_STORAGE, useValue: storage }, provideTestTranslations()],
  });
  return { storage, store: TestBed.inject(RoleStore) };
}

describe('AvatarMenuComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('AC-SHELL-03 AC-A11Y-03 the button shows the initials and is named "AR, account menu"', async () => {
    await renderAvatar();
    const button = await screen.findByRole('button', { name: 'AR, account menu' });
    expect(button.textContent).toContain('AR');
  });

  it('AC-SHELL-03 opens a menu to choose Underwriter or Viewer', async () => {
    await renderAvatar();
    await userEvent.click(await screen.findByRole('button', { name: 'AR, account menu' }));
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent.trim())).toEqual(['Underwriter', 'Viewer']);
  });

  it('AC-SHELL-03 the role is underwriter until one is chosen', async () => {
    const { store, storage } = await renderAvatar();
    expect(store.role()).toBe('underwriter');
    expect(storage.items.has(ROLE_STORAGE_KEY)).toBe(false);
  });

  it('AC-SHELL-03 choosing Viewer switches the role and keeps it in localStorage', async () => {
    const { store, storage } = await renderAvatar();
    await userEvent.click(await screen.findByRole('button', { name: 'AR, account menu' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Viewer' }));
    expect(store.role()).toBe('viewer');
    expect(storage.items.get(ROLE_STORAGE_KEY)).toBe('viewer');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('AC-SHELL-03 choosing Underwriter switches back', async () => {
    const storage = new FakeStorage();
    storage.setItem(ROLE_STORAGE_KEY, 'viewer');
    const { store } = await renderAvatar(storage);
    expect(store.role()).toBe('viewer');
    await userEvent.click(await screen.findByRole('button', { name: 'AR, account menu' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Underwriter' }));
    expect(store.role()).toBe('underwriter');
    expect(storage.items.get(ROLE_STORAGE_KEY)).toBe('underwriter');
  });
});
