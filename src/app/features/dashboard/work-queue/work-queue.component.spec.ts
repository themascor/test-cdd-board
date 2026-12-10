import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { render, screen, waitFor, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { defer, NEVER, type Observable, of, throwError } from 'rxjs';

import type { WorkQueueItem } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';
import { provideTestTranslations } from '@testing/index';

import { WorkQueueStore } from './state/work-queue.store';
import { WorkQueue } from './work-queue.component';

/** A work queue item, with the fields the tabs tell apart. */
function item(
  id: number,
  account: string,
  fields: Pick<WorkQueueItem, 'assigneeId' | 'status' | 'type'>,
): WorkQueueItem {
  return {
    id,
    priority: 'High',
    account,
    accountId: id,
    line: 'Cyber Liability',
    originator: 'Sam Masters',
    created: '2025-04-16',
    due: '2025-04-23',
    ...fields,
  };
}

// The session is user 1: two items are assigned to them, two are pending review, two are referrals.
const ITEMS: readonly WorkQueueItem[] = [
  item(1, 'NAMEX Tech Solutions', {
    assigneeId: 1,
    status: 'New',
    type: 'Underwriter Referral',
  }),
  item(2, 'Maritime Logistics Corp', { assigneeId: 1, status: 'Completed', type: 'Email' }),
  item(3, 'GreenField Energy Ltd', {
    assigneeId: 2,
    status: 'Pending Review',
    type: 'Quote Request',
  }),
  item(4, 'NorthStar Financial Group', {
    assigneeId: 3,
    status: 'Pending Review',
    type: 'Underwriter Referral',
  }),
  item(5, 'Alliance Healthcare Systems', { assigneeId: 2, status: 'New', type: 'Email' }),
];

const TAB_NAMES = ['Assigned to me (2)', 'Pending Review (2)', 'Referrals (2)'] as const;

/** Renders the card at a URL, once the table has its rows. */
async function renderCard(url = '/dashboard') {
  const view = await render(WorkQueue, {
    providers: [
      provideTestTranslations(),
      {
        provide: ReferenceDataService,
        useValue: {
          session$: of({ id: 1, name: 'Arthur', initials: 'AR' }),
          workQueue$: of(ITEMS),
        },
      },
    ],
    routes: [{ path: 'dashboard', children: [] }],
  });
  await view.navigate(url);
  await waitFor(() => {
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
  });
  return view;
}

/** Renders the card with a work queue that comes from `workQueue$`, without waiting for rows. */
async function renderCardWith(
  workQueue$: Observable<readonly WorkQueueItem[]>,
  url = '/dashboard',
) {
  const view = await render(WorkQueue, {
    providers: [
      provideTestTranslations(),
      {
        provide: ReferenceDataService,
        useValue: { session$: of({ id: 1, name: 'Arthur', initials: 'AR' }), workQueue$ },
      },
    ],
    routes: [{ path: 'dashboard', children: [] }],
  });
  await view.navigate(url);
  return view;
}

/** The client names the table shows, in row order. */
function shownClients(): string[] {
  const panel = screen.getByRole('tabpanel');
  return within(panel)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[1]?.firstElementChild?.textContent.trim() ?? '');
}

describe('WorkQueue', () => {
  it('AC-DASH-01 AC-A11Y-07 shows a tablist of Assigned to me, Pending Review and Referrals, each with its count', async () => {
    await renderCard();

    const tablist = screen.getByRole('tablist');
    expect(
      within(tablist)
        .getAllByRole('tab')
        .map((tab) => tab.textContent.trim()),
    ).toEqual([...TAB_NAMES]);
  });

  it('AC-DASH-02 marks Assigned to me selected by default and shows only its rows', async () => {
    await renderCard();

    expect(screen.getByRole('tab', { name: TAB_NAMES[0] }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByRole('tab', { name: TAB_NAMES[1] }).getAttribute('aria-selected')).toBe(
      'false',
    );
    expect(shownClients()).toEqual(['NAMEX Tech Solutions', 'Maritime Logistics Corp']);
  });

  it('AC-DASH-02 selecting a tab marks it selected, shows only its rows and writes query param wq', async () => {
    await renderCard();

    await userEvent.click(screen.getByRole('tab', { name: TAB_NAMES[1] }));

    await waitFor(() => {
      expect(shownClients()).toEqual(['GreenField Energy Ltd', 'NorthStar Financial Group']);
    });
    expect(screen.getByRole('tab', { name: TAB_NAMES[1] }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByRole('tab', { name: TAB_NAMES[0] }).getAttribute('aria-selected')).toBe(
      'false',
    );
    expect(TestBed.inject(Router).url).toBe('/dashboard?wq=pending');
  });

  it('AC-DASH-02 restores the selected tab from query param wq', async () => {
    await renderCard('/dashboard?wq=referrals');

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: TAB_NAMES[2] }).getAttribute('aria-selected')).toBe(
        'true',
      );
    });
    expect(shownClients()).toEqual(['NAMEX Tech Solutions', 'NorthStar Financial Group']);
  });

  it('AC-A11Y-07 the table is the tabpanel, labelled by the selected tab', async () => {
    await renderCard('/dashboard?wq=pending');

    const panel = screen.getByRole('tabpanel', { name: TAB_NAMES[1] });
    expect(within(panel).getByRole('table')).toBeTruthy();
    expect(screen.getByRole('tab', { name: TAB_NAMES[1] }).getAttribute('aria-controls')).toBe(
      panel.id,
    );
  });

  it('AC-A11Y-07 only the selected tab is in the tab order (roving tabindex)', async () => {
    await renderCard('/dashboard?wq=pending');

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: TAB_NAMES[1] }).tabIndex).toBe(0);
    });
    expect(screen.getByRole('tab', { name: TAB_NAMES[0] }).tabIndex).toBe(-1);
    expect(screen.getByRole('tab', { name: TAB_NAMES[2] }).tabIndex).toBe(-1);
  });

  it('AC-A11Y-07 the arrow keys move focus to the next and previous tab, wrapping, and select it', async () => {
    await renderCard();
    screen.getByRole('tab', { name: TAB_NAMES[0] }).focus();

    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('tab', { name: TAB_NAMES[1] }));
    });
    expect(screen.getByRole('tab', { name: TAB_NAMES[1] }).getAttribute('aria-selected')).toBe(
      'true',
    );

    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('tab', { name: TAB_NAMES[0] }));
    });

    await userEvent.keyboard('{ArrowLeft}');
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('tab', { name: TAB_NAMES[2] }));
    });
    expect(screen.getByRole('tab', { name: TAB_NAMES[2] }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('AC-A11Y-07 Home and End move focus to the first and last tab', async () => {
    await renderCard('/dashboard?wq=pending');
    screen.getByRole('tab', { name: TAB_NAMES[1] }).focus();

    await userEvent.keyboard('{End}');
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('tab', { name: TAB_NAMES[2] }));
    });

    await userEvent.keyboard('{Home}');
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('tab', { name: TAB_NAMES[0] }));
    });
  });

  it('AC-STATE-01 the card provides its own store, which is not in the root injector', async () => {
    await renderCard();

    expect(() => TestBed.inject(WorkQueueStore)).toThrow();
  });

  it('AC-DATA-11 AC-UI-21 AC-TEST-10 shows the rows skeleton at the slot height, marked, while the work queue loads', async () => {
    const { container } = await renderCardWith(NEVER);

    const skeleton = await screen.findByRole('status', { name: 'Loading' });
    expect(skeleton.getAttribute('aria-busy')).toBe('true');
    expect(skeleton.style.height).toBe('551px');
    const section = container.querySelector('[data-loading-section="work-queue"]');
    expect(section?.contains(skeleton)).toBe(true);
    expect(skeleton.querySelector('[data-skeleton-row]')).not.toBeNull();
    expect(skeleton.querySelector('[data-skeleton-line]')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('AC-DATA-11 shows an error with Retry when the work queue fails, and Retry asks the cached work queue again', async () => {
    let requests = 0;
    await renderCardWith(
      defer(() => {
        requests += 1;
        return requests === 1 ? throwError(() => new Error('boom')) : of(ITEMS);
      }),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('tab', { name: TAB_NAMES[0] })).toBeTruthy();
    expect(requests).toBe(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('AC-DATA-11 shows the empty state in a tab with no items, and the tabs keep their counts', async () => {
    await renderCardWith(
      of(ITEMS.filter((workItem) => workItem.type !== 'Underwriter Referral')),
      '/dashboard?wq=referrals',
    );

    expect(await screen.findByText('No items in this tab.')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Assigned to me (1)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Referrals (0)' })).toBeTruthy();
  });
});
