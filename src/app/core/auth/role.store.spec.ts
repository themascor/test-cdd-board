import { TestBed } from '@angular/core/testing';

import { ROLE_STORAGE_KEY } from './auth.constants';
import { ROLE_STORAGE } from './auth.tokens';
import type { RoleStorage } from './models/role.model';
import { RoleStore } from './role.store';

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

describe('RoleStore', () => {
  let storage: FakeStorage;

  function createStore(): RoleStore {
    TestBed.configureTestingModule({ providers: [{ provide: ROLE_STORAGE, useValue: storage }] });
    return TestBed.inject(RoleStore);
  }

  beforeEach(() => {
    storage = new FakeStorage();
  });

  it('AC-DATA-04 DEC-09 the role is underwriter until one is chosen', () => {
    expect(createStore().role()).toBe('underwriter');
  });

  it('AC-DATA-04 DEC-09 setRole changes the role signal', () => {
    const store = createStore();

    store.setRole('viewer');

    expect(store.role()).toBe('viewer');
  });

  it('AC-DATA-04 DEC-09 setRole keeps the role in localStorage', () => {
    createStore().setRole('viewer');

    expect(storage.items.get(ROLE_STORAGE_KEY)).toBe('viewer');
  });

  it('AC-DATA-04 DEC-09 a role kept earlier is the role at start', () => {
    storage.setItem(ROLE_STORAGE_KEY, 'viewer');

    expect(createStore().role()).toBe('viewer');
  });

  it('AC-DATA-04 DEC-09 a kept value that is no role falls back to underwriter', () => {
    storage.setItem(ROLE_STORAGE_KEY, 'admin');

    expect(createStore().role()).toBe('underwriter');
  });

  it('AC-DATA-04 DEC-09 storage that refuses to read or write leaves the role working', () => {
    const refusing: RoleStorage = {
      getItem: () => {
        throw new Error('storage denied');
      },
      setItem: () => {
        throw new Error('storage denied');
      },
    };
    TestBed.configureTestingModule({ providers: [{ provide: ROLE_STORAGE, useValue: refusing }] });
    const store = TestBed.inject(RoleStore);

    expect(store.role()).toBe('underwriter');
    store.setRole('viewer');
    expect(store.role()).toBe('viewer');
  });
});
