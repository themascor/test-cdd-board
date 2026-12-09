import { render, screen } from '@testing-library/angular';

import { provideTestTranslations } from '../../../../testing';
import { LossRatioPill } from './loss-ratio-pill.component';

async function renderPill(value: number | null): Promise<HTMLElement | null> {
  const { container } = await render(LossRatioPill, {
    inputs: { value },
    providers: [provideTestTranslations()],
  });
  return container.querySelector<HTMLElement>('[data-tone]');
}

describe('LossRatioPill', () => {
  it.each([0, 22, 25, 32, 34.9])('DEC-12 colours %s% as success (below 35%)', async (value) => {
    const pill = await renderPill(value);
    expect(pill?.dataset['tone']).toBe('success');
    expect(pill?.classList.contains('bg-success')).toBe(true);
  });

  it.each([35, 38, 55, 58.3, 59.9])(
    'DEC-12 colours %s% as warning (35% to below 60%)',
    async (value) => {
      const pill = await renderPill(value);
      expect(pill?.dataset['tone']).toBe('warning');
      expect(pill?.classList.contains('bg-warning')).toBe(true);
    },
  );

  it.each([60, 67, 78, 100])('DEC-12 colours %s% as danger (60% and above)', async (value) => {
    const pill = await renderPill(value);
    expect(pill?.dataset['tone']).toBe('danger');
    expect(pill?.classList.contains('bg-danger')).toBe(true);
  });

  it('DEC-13 shows the ratio as a percentage with at most one decimal', async () => {
    await renderPill(58.33);
    screen.getByText('58.3%');
  });

  it('DEC-12 shows N/A, not a coloured pill, when the loss ratio is null', async () => {
    const pill = await renderPill(null);
    expect(pill).toBeNull();
    screen.getByText('N/A');
  });
});
