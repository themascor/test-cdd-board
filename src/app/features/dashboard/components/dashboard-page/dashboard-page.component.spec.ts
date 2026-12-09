import { render, screen } from '@testing-library/angular';
import { NEVER } from 'rxjs';

import { ReferenceDataService } from '../../../../core/data/reference-data.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { provideTestTranslations } from '../../../../../testing';
import { DashboardPage } from './dashboard-page.component';

async function renderPage() {
  return render(DashboardPage, {
    providers: [
      provideTestTranslations(),
      { provide: ReferenceDataService, useValue: { latestNews$: NEVER, portfolioGoals$: NEVER } },
      { provide: ToastService, useValue: { show: vi.fn() } },
    ],
  });
}

/** The slot placeholders the page holds, in document order (AD-05). */
function slotNames(root: ParentNode): (string | null)[] {
  return [...root.querySelectorAll('[data-slot]')].map((slot) => slot.getAttribute('data-slot'));
}

describe('DashboardPage', () => {
  it('AC-DASH-08 AC-DASH-09 shows the Quick actions and Market intelligence cards', async () => {
    const { container } = await renderPage();

    expect(container.querySelector('app-quick-actions')).not.toBeNull();
    expect(container.querySelector('app-market-intelligence')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Quick actions' })).toBeTruthy();
  });

  it('AC-DASH-06 shows the Portfolio goals card where the portfolio-goals slot was (AD-05)', async () => {
    const { container } = await renderPage();

    expect(container.querySelector('app-portfolio-goals')).not.toBeNull();
    expect(slotNames(container)).not.toContain('portfolio-goals');
  });

  it('AC-DASH-08 AC-DASH-09 leaves one slot each for work-queue and my-accounts (AD-05)', async () => {
    const { container } = await renderPage();

    expect(slotNames(container)).toEqual(['work-queue', 'my-accounts']);
  });

  it('AC-DASH-08 AC-DASH-09 the My accounts slot has id my-accounts and is the my-accounts placeholder (AD-16)', async () => {
    const { container } = await renderPage();

    const slot = container.querySelector('#my-accounts');
    expect(slot).not.toBeNull();
    expect(slot?.getAttribute('data-slot')).toBe('my-accounts');
    expect(container.querySelectorAll('#my-accounts')).toHaveLength(1);
  });

  it('AC-UI-03 the frame adds no scroll container: nothing in it sets overflow', async () => {
    const { container } = await renderPage();

    const scrolling = [...container.querySelectorAll('*')].filter((el) =>
      /\boverflow(-[xy])?-(auto|scroll)\b/.test(el.getAttribute('class') ?? ''),
    );
    expect(scrolling).toEqual([]);
  });
});
