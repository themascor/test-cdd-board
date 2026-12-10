import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NetworkStatus } from './network-status';

function reportNavigatorOnline(value: boolean): void {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(value);
}

describe('NetworkStatus', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('AC-PWA-10 starts online when the browser reports a network', () => {
    reportNavigatorOnline(true);
    expect(TestBed.inject(NetworkStatus).online()).toBe(true);
  });

  it('AC-PWA-10 starts offline when the browser reports no network', () => {
    reportNavigatorOnline(false);
    expect(TestBed.inject(NetworkStatus).online()).toBe(false);
  });

  it('AC-PWA-10 follows the offline and online events of the window', () => {
    reportNavigatorOnline(true);
    const status = TestBed.inject(NetworkStatus);

    window.dispatchEvent(new Event('offline'));
    expect(status.online()).toBe(false);

    window.dispatchEvent(new Event('online'));
    expect(status.online()).toBe(true);
  });

  it('AC-PWA-10 stops listening when the app is destroyed', () => {
    reportNavigatorOnline(true);
    const status = TestBed.inject(NetworkStatus);
    TestBed.resetTestingModule();

    window.dispatchEvent(new Event('offline'));
    expect(status.online()).toBe(true);
  });
});
