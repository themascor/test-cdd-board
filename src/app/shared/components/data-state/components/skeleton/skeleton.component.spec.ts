import { signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';

import { provideReducedMotion, provideTestTranslations } from '@testing/index';

import type { SkeletonShape } from '../../models/data-state.model';
import { SkeletonComponent } from './skeleton.component';

async function renderSkeleton(shape: SkeletonShape, height: number, reduced = false) {
  const view = await render(SkeletonComponent, {
    inputs: { shape, height },
    providers: [provideTestTranslations(), provideReducedMotion(signal(reduced))],
  });
  const card = view.container.querySelector<HTMLElement>('[data-skeleton]') ?? document.body;
  return { ...view, card };
}

function blocks(card: HTMLElement): HTMLElement[] {
  return [...card.querySelectorAll<HTMLElement>('[data-skeleton-block]')];
}

describe('SkeletonComponent', () => {
  describe('the rows shape', () => {
    it('AC-UI-18 AC-UI-21 draws a heading bar and then five rows that fill a 300 px card', async () => {
      const { card } = await renderSkeleton('rows', 300);

      const parts = [...card.querySelectorAll('[data-skeleton-heading], [data-skeleton-row]')];
      expect(parts.map((part) => part.hasAttribute('data-skeleton-heading'))).toEqual([
        true,
        false,
        false,
        false,
        false,
        false,
      ]);
    });

    it('AC-UI-18 gives each row several blocks, never one solid block', async () => {
      const { card } = await renderSkeleton('rows', 300);

      for (const row of card.querySelectorAll('[data-skeleton-row]')) {
        expect(row.querySelectorAll('[data-skeleton-block]').length).toBeGreaterThan(1);
      }
    });

    it('AC-UI-18 draws fewer rows in a shorter card', async () => {
      const { card } = await renderSkeleton('rows', 160);

      expect(card.querySelectorAll('[data-skeleton-row]')).toHaveLength(2);
    });

    it('AC-UI-18 draws at least one row even in a card too short for the first', async () => {
      const { card } = await renderSkeleton('rows', 40);

      expect(card.querySelectorAll('[data-skeleton-row]')).toHaveLength(1);
    });
  });

  describe('the lines shape', () => {
    it('AC-UI-18 AC-UI-21 draws a heading bar and then nine text lines that fill a 300 px card', async () => {
      const { card } = await renderSkeleton('lines', 300);

      expect(card.querySelector('[data-skeleton-heading]')).not.toBeNull();
      expect(card.querySelectorAll('[data-skeleton-line]')).toHaveLength(9);
      expect(card.querySelector('[data-skeleton-row]')).toBeNull();
    });

    it('AC-UI-18 ends the text with a line shorter than the others', async () => {
      const { card } = await renderSkeleton('lines', 300);

      const widths = [...card.querySelectorAll<HTMLElement>('[data-skeleton-line]')].map(
        (line) => line.style.width,
      );
      expect(widths.at(-1)).toBe('60%');
      expect(widths.slice(0, -1)).not.toContain('60%');
    });
  });

  it('AC-UI-18 is a card with the surface fill, a border and the card radius, holding border-coloured pill blocks', async () => {
    const { card } = await renderSkeleton('rows', 300);

    expect(card.classList).toContain('bg-surface');
    expect(card.classList).toContain('border');
    expect(card.classList).toContain('border-border');
    expect(card.classList).toContain('rounded-card');
    expect(card.hasAttribute('data-skeleton')).toBe(true);
    const all = blocks(card);
    expect(all.length).toBeGreaterThan(1);
    for (const block of all) {
      expect(block.classList).toContain('bg-border');
      expect(block.classList).toContain('rounded-pill');
    }
  });

  it('AC-UI-20 keeps the given height', async () => {
    const { card } = await renderSkeleton('rows', 240);

    expect(card.style.height).toBe('240px');
  });

  it('AC-UI-20 is a busy status with the translated label', async () => {
    await renderSkeleton('lines', 240);

    const status = screen.getByRole('status', { name: 'Loading' });
    expect(status.getAttribute('aria-busy')).toBe('true');
    expect(status.hasAttribute('data-skeleton')).toBe(true);
    expect(status.getAttribute('data-check')).toBe('card');
  });

  it('AC-UI-20 hides every block from assistive technology', async () => {
    const { card } = await renderSkeleton('rows', 300);

    for (const block of blocks(card)) {
      expect(block.closest('[aria-hidden="true"]')).not.toBeNull();
    }
  });

  describe('the shimmer', () => {
    async function renderWithMotion(reduced: ReturnType<typeof signal<boolean>>) {
      const view = await render(SkeletonComponent, {
        inputs: { shape: 'rows', height: 240 },
        providers: [provideTestTranslations(), provideReducedMotion(reduced)],
      });
      return view;
    }

    it('AC-UI-19 shows a shimmer band that animates while motion is not reduced', async () => {
      const { container } = await renderWithMotion(signal(false));

      const band = container.querySelector('[data-skeleton-shimmer]');
      expect(band).not.toBeNull();
      expect(band?.classList).toContain('animate-shimmer');
      expect(band?.getAttribute('aria-hidden')).toBe('true');
    });

    it('AC-UI-19 shows no shimmer band under reduced motion, and the blocks stay', async () => {
      const { container } = await renderWithMotion(signal(true));

      expect(container.querySelector('[data-skeleton-shimmer]')).toBeNull();
      expect(container.querySelectorAll('[data-skeleton-block]').length).toBeGreaterThan(1);
    });

    it('AC-UI-19 the band comes and goes as the preference changes', async () => {
      const reduced = signal(false);
      const { container, fixture } = await renderWithMotion(reduced);
      expect(container.querySelector('[data-skeleton-shimmer]')).not.toBeNull();

      reduced.set(true);
      await fixture.whenStable();
      expect(container.querySelector('[data-skeleton-shimmer]')).toBeNull();

      reduced.set(false);
      await fixture.whenStable();
      expect(container.querySelector('[data-skeleton-shimmer]')).not.toBeNull();
    });
  });
});
