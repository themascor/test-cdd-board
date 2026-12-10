import { SwUpdate, type VersionEvent } from '@angular/service-worker';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { provideTestTranslations } from '@testing/index';

import { UpdatePromptComponent } from './update-prompt.component';
import { PAGE_RELOAD } from '@core/updates/update.tokens';

const MESSAGE = 'A new version is available';

const versionReady: VersionEvent = {
  type: 'VERSION_READY',
  currentVersion: { hash: 'old' },
  latestVersion: { hash: 'new' },
};
const versionDetected: VersionEvent = { type: 'VERSION_DETECTED', version: { hash: 'new' } };
const noNewVersion: VersionEvent = { type: 'NO_NEW_VERSION_DETECTED', version: { hash: 'old' } };

interface Options {
  enabled?: boolean;
  activateUpdate?: () => Promise<boolean>;
}

async function renderPrompt({ enabled = true, activateUpdate }: Options = {}) {
  const versionUpdates = new Subject<VersionEvent>();
  const calls: string[] = [];
  const activate = vi.fn(() => {
    calls.push('activate');
    return activateUpdate ? activateUpdate() : Promise.resolve(true);
  });
  const reloadPage = vi.fn(() => {
    calls.push('reload');
  });
  const view = await render(UpdatePromptComponent, {
    providers: [
      {
        provide: SwUpdate,
        useValue: { isEnabled: enabled, versionUpdates, activateUpdate: activate },
      },
      { provide: PAGE_RELOAD, useValue: reloadPage },
      provideTestTranslations(),
    ],
  });
  const emit = (event: VersionEvent) => {
    versionUpdates.next(event);
    view.fixture.detectChanges();
  };
  return { view, emit, activate, reloadPage, calls };
}

describe('UpdatePromptComponent', () => {
  it('AC-PWA-12 is hidden until the service worker reports a version ready', async () => {
    const { emit } = await renderPrompt();
    expect(screen.queryByText(MESSAGE)).toBeNull();

    emit(versionReady);

    expect(screen.getByText(MESSAGE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeTruthy();
  });

  it('AC-PWA-12 stays hidden for other version events', async () => {
    const { emit } = await renderPrompt();

    emit(versionDetected);
    emit(noNewVersion);

    expect(screen.queryByText(MESSAGE)).toBeNull();
  });

  it('AC-PWA-12 Reload activates the update, then reloads the page', async () => {
    const { emit, activate, reloadPage, calls } = await renderPrompt();
    emit(versionReady);

    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await vi.waitFor(() => {
      expect(reloadPage).toHaveBeenCalledTimes(1);
    });
    expect(activate).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(['activate', 'reload']);
  });

  it('AC-PWA-12 the page is not reloaded before the update is activated', async () => {
    let finish: (value: boolean) => void = () => undefined;
    const { emit, reloadPage } = await renderPrompt({
      activateUpdate: () =>
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
    });
    emit(versionReady);

    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(reloadPage).not.toHaveBeenCalled();

    finish(true);
    await vi.waitFor(() => {
      expect(reloadPage).toHaveBeenCalledTimes(1);
    });
  });

  it('AC-PWA-12 Reload still reloads the page when the update cannot be activated', async () => {
    const { emit, reloadPage } = await renderPrompt({
      activateUpdate: () => Promise.reject(new Error('activation failed')),
    });
    emit(versionReady);

    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await vi.waitFor(() => {
      expect(reloadPage).toHaveBeenCalledTimes(1);
    });
  });

  it('AC-PWA-12 has no auto-dismiss: the prompt is still there long after it appeared', async () => {
    vi.useFakeTimers();
    try {
      const { emit } = await renderPrompt();
      emit(versionReady);

      await vi.advanceTimersByTimeAsync(60_000);

      expect(screen.getByText(MESSAGE)).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('AC-PWA-12 Dismiss hides the prompt without activating or reloading', async () => {
    const { emit, activate, reloadPage } = await renderPrompt();
    emit(versionReady);

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByText(MESSAGE)).toBeNull();
    expect(activate).not.toHaveBeenCalled();
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('AC-PWA-12 a dismissed prompt comes back with the next new version', async () => {
    const { emit } = await renderPrompt();
    emit(versionReady);
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(MESSAGE)).toBeNull();

    emit(versionReady);

    expect(screen.getByText(MESSAGE)).toBeTruthy();
  });

  it('AC-PWA-12 does nothing when the service worker is disabled (the dev server)', async () => {
    const { emit } = await renderPrompt({ enabled: false });

    emit(versionReady);

    expect(screen.queryByText(MESSAGE)).toBeNull();
  });

  it('AC-PWA-12 does nothing where no service worker is configured at all', async () => {
    await render(UpdatePromptComponent, {
      providers: [{ provide: PAGE_RELOAD, useValue: vi.fn() }, provideTestTranslations()],
    });

    expect(screen.queryByText(MESSAGE)).toBeNull();
    expect(screen.getByRole('status').textContent.trim()).toBe('');
  });

  it('AC-PWA-12 the prompt sits in a status region that is in the page before it appears', async () => {
    const { emit } = await renderPrompt();
    const region = screen.getByRole('status');
    expect(region.textContent.trim()).toBe('');

    emit(versionReady);

    expect(region.textContent).toContain(MESSAGE);
  });
});
