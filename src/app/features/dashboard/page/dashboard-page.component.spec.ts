import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { render, screen, waitFor, within } from '@testing-library/angular';
import { NEVER, Observable, of } from 'rxjs';

import { BASE_PATH_DEFAULT } from '@api/index';
import type { WorkQueueItem } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';
import { ToastService } from '@shared/components/toast/toast.service';
import { provideTestTranslations } from '@testing/index';

import { MyAccountsStore } from '@features/dashboard/my-accounts/state/my-accounts.store';

import { DashboardPage } from './dashboard-page.component';

const ITEMS: readonly WorkQueueItem[] = [
  {
    id: 1,
    type: 'Underwriter Referral',
    priority: 'High',
    account: 'NAMEX Tech Solutions',
    accountId: 1,
    line: 'Cyber Liability',
    originator: 'Sam Masters',
    status: 'New',
    created: '2025-04-16',
    due: '2025-04-23',
    assigneeId: 1,
  },
];

async function renderPage(workQueue$: Observable<readonly WorkQueueItem[]> = NEVER) {
  return render(DashboardPage, {
    providers: [
      MyAccountsStore,
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      {
        provide: ReferenceDataService,
        useValue: {
          latestNews$: NEVER,
          portfolioGoals$: NEVER,
          workQueue$,
          session$: of({ id: 1, name: 'Arthur', initials: 'AR' }),
        },
      },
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

  it('AC-DASH-03 the work-queue slot holds the Work Queue card, with its tabs and the table of the selected tab', async () => {
    const { container } = await renderPage(of(ITEMS));

    const slot = container.querySelector('[data-slot="work-queue"]');
    expect(within(slot as HTMLElement).getByRole('region', { name: 'Work Queue' })).toBeTruthy();
    await waitFor(() => {
      expect(within(slot as HTMLElement).getByText('NAMEX Tech Solutions')).toBeTruthy();
    });
  });

  it("AC-UI-17 the work-queue slot's design height (551 px, D-DASH.work-queue) is its min-height, not its height", async () => {
    const { container } = await renderPage();

    const slot = container.querySelector<HTMLElement>('[data-slot="work-queue"]');
    expect(slot?.style.minHeight).toBe('551px');
    expect(slot?.style.height).toBe('');
    expect(slot?.className).not.toMatch(/(^|\s)h-\[/);
  });

  it('AC-DASH-10 the my-accounts slot holds the My accounts card, loading its accounts', async () => {
    const { container } = await renderPage();

    const slot = container.querySelector('[data-slot="my-accounts"]');
    expect(slot?.querySelector('app-my-accounts')).not.toBeNull();
    expect(within(slot as HTMLElement).getByRole('status', { name: 'Loading' })).toBeTruthy();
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

    // The Work Queue table scrolls its own rows and, like the My accounts table, scrolls itself when
    // narrow; the frame doesn't.
    const scrolling = [...container.querySelectorAll('*')].filter(
      (el) =>
        !el.closest('app-work-queue-table') &&
        !el.closest('app-my-accounts-table') &&
        /\boverflow(-[xy])?-(auto|scroll)\b/.test(el.getAttribute('class') ?? ''),
    );
    expect(scrolling).toEqual([]);
  });
});
