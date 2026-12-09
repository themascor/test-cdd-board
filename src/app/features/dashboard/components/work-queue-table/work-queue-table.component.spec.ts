import { render, screen, waitFor, within } from '@testing-library/angular';

import type { WorkQueueItem } from '../../../../api/generated';
import { provideTestTranslations } from '../../../../../testing';
import { WorkQueueTable } from './work-queue-table.component';

const referral: WorkQueueItem = {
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
};
const review: WorkQueueItem = {
  id: 4,
  type: 'Underwriter Referral',
  priority: 'Medium',
  account: 'NorthStar Financial Group',
  accountId: 6,
  line: 'D&O Liability',
  originator: 'Ana Killian',
  status: 'Pending Review',
  created: '2025-04-22',
  due: '2025-04-29',
  assigneeId: 2,
};
const done: WorkQueueItem = {
  id: 5,
  type: 'Email',
  priority: 'Low',
  account: 'Alliance Healthcare Systems',
  accountId: 7,
  line: 'Medical Malpractice',
  originator: 'Ana Killian',
  status: 'Completed',
  created: '2025-04-28',
  due: '2025-05-05',
  assigneeId: 1,
};

// The virtual viewport has no size in jsdom, so it renders only the first few rows: the tests
// here use at most three, and e2e/work-queue.spec.ts covers real scrolling.
async function renderTable(rows: readonly WorkQueueItem[]) {
  const view = await render(WorkQueueTable, {
    providers: [provideTestTranslations()],
    inputs: { rows },
  });
  // The viewport renders its rows after its first measure.
  await waitFor(() => {
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
  });
  return view;
}

/** The queries within the table's n-th body row (the header's row is not counted). */
function bodyRow(index: number) {
  const row = screen.getAllByRole('row')[index + 1];
  if (!row) throw new Error(`no body row ${String(index)}`);
  return within(row);
}

describe('WorkQueueTable', () => {
  it('AC-DASH-03 names the columns Originator, Client/Line, Type, Status and Created, in order', async () => {
    await renderTable([referral]);

    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent.trim());
    expect(headers).toEqual(['Originator', 'Client/Line', 'Type', 'Status', 'Created', 'Actions']);
  });

  it('AC-DASH-03 shows the originator as an initials avatar beside the name', async () => {
    await renderTable([referral]);

    const row = bodyRow(0);
    expect(row.getByText('SM')).toBeTruthy();
    expect(row.getByText('Sam Masters')).toBeTruthy();
  });

  it('AC-DASH-03 shows the client name with its line below, and the type', async () => {
    await renderTable([referral]);

    const [client, type] = bodyRow(0).getAllByRole('cell').slice(1, 3);
    // The name first, the line below it.
    expect([...(client?.children ?? [])].map((part) => part.textContent.trim())).toEqual([
      'NAMEX Tech Solutions',
      'Cyber Liability',
    ]);
    expect(type?.textContent.trim()).toBe('Underwriter Referral');
  });

  it.each([
    ['New', referral, 'bg-primary'],
    ['Pending Review', review, 'bg-warning'],
    ['Completed', done, 'bg-success'],
  ])('AC-DASH-03 the %s status shows a dot in %s', async (status, item, utility) => {
    await renderTable([item]);

    const cell = bodyRow(0).getByText(status).closest('[role=cell]');
    expect(cell?.querySelector('[data-dot]')?.classList.contains(utility)).toBe(true);
  });

  it('AC-DASH-03 shows the created date as MM/DD/YYYY', async () => {
    await renderTable([referral, review]);

    expect(bodyRow(0).getByText('04/16/2025')).toBeTruthy();
    expect(bodyRow(1).getByText('04/22/2025')).toBeTruthy();
  });

  it('AC-DASH-03 gives each row an actions button named "Actions for <client>"', async () => {
    await renderTable([referral, review]);

    expect(screen.getByRole('button', { name: 'Actions for NAMEX Tech Solutions' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Actions for NorthStar Financial Group' }),
    ).toBeTruthy();
  });
});
