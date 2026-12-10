import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';

import { provideAppServiceWorker } from './service-worker.provider';

interface FakeServiceWorkerContainer {
  controller: null;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  getRegistration: ReturnType<typeof vi.fn>;
  register: ReturnType<typeof vi.fn>;
}

/** Makes `navigator.serviceWorker` exist, as it does in a browser on a secure origin. */
function stubServiceWorkerSupport(): FakeServiceWorkerContainer {
  const container: FakeServiceWorkerContainer = {
    controller: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    getRegistration: vi.fn(() => Promise.resolve(undefined)),
    register: vi.fn(() => Promise.resolve({})),
  };
  vi.stubGlobal('navigator', { serviceWorker: container });
  return container;
}

async function startApp(devMode: boolean): Promise<void> {
  TestBed.configureTestingModule({ providers: [provideAppServiceWorker(devMode)] });
  TestBed.inject(SwUpdate);
  await TestBed.inject(ApplicationRef).whenStable();
}

describe('provideAppServiceWorker', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('AC-PWA-06 registers ngsw-worker.js in a production build, where the worker is enabled', async () => {
    const container = stubServiceWorkerSupport();

    await startApp(false);

    expect(TestBed.inject(SwUpdate).isEnabled).toBe(true);
    await vi.waitFor(() => {
      expect(container.register).toHaveBeenCalledOnce();
    });
    expect(container.register.mock.calls[0]?.[0]).toBe('ngsw-worker.js');
  });

  it('AC-PWA-06 registers nothing in dev mode, even when the browser supports service workers', async () => {
    const container = stubServiceWorkerSupport();

    await startApp(true);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(TestBed.inject(SwUpdate).isEnabled).toBe(false);
    expect(container.register).not.toHaveBeenCalled();
  });
});
