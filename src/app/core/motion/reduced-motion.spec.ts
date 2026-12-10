import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ReducedMotion } from './reduced-motion';

const QUERY = '(prefers-reduced-motion: reduce)';

/** A fake `matchMedia` whose reduced-motion query starts at `matches` and can change. */
function fakeMatchMedia(matches: boolean): { change: (matches: boolean) => void } {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const media = {
    matches,
    addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
      listeners.delete(listener);
    },
  };
  vi.stubGlobal('matchMedia', (query: string) => ({
    ...media,
    matches: query === QUERY && media.matches,
  }));
  return {
    change: (next) => {
      media.matches = next;
      listeners.forEach((listener) => {
        listener({ matches: next });
      });
    },
  };
}

describe('ReducedMotion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('AC-UI-19 starts reduced when the person prefers reduced motion', () => {
    fakeMatchMedia(true);
    expect(TestBed.inject(ReducedMotion).reduced()).toBe(true);
  });

  it('AC-UI-19 starts not reduced when the person has no preference', () => {
    fakeMatchMedia(false);
    expect(TestBed.inject(ReducedMotion).reduced()).toBe(false);
  });

  it('AC-UI-19 follows the change event of the media query', () => {
    const media = fakeMatchMedia(false);
    const motion = TestBed.inject(ReducedMotion);

    media.change(true);
    expect(motion.reduced()).toBe(true);

    media.change(false);
    expect(motion.reduced()).toBe(false);
  });

  it('AC-UI-19 reports false where matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(TestBed.inject(ReducedMotion).reduced()).toBe(false);
  });
});
