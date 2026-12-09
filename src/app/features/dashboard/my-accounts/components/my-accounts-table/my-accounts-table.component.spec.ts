import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';
import { render, screen, waitFor, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import type { Account } from '@api/index';
import { RoleStore } from '@core/auth/role.store';
import type { Role } from '@core/auth/models/role.model';
import { provideTestTranslations } from '@testing/index';

import type { AccountGroup, AccountSort } from '../../models/my-accounts.model';
import { MyAccountsTable } from './my-accounts-table.component';

function account(overrides: Partial<Account> & Pick<Account, 'id' | 'name'>): Account {
  return {
    segment: 'Large Enterprise',
    status: 'Active',
    owner: 1,
    line: 'D&O Liability',
    broker: 'Willis Towers',
    renewalDate: '2025-04-16',
    premium: 2300000,
    ratedPremium: 2800000,
    lossRatio: 32,
    appetite: 'High',
    triage: 180,
    winnability: 'Very Strong',
    address: { line1: '1200 Innovation Way', line2: 'San Jose, CA 95134' },
    accountNumber: '48211',
    underwriter: 'Kate Johnson',
    logoUrl: null,
    stage: 'Quote',
    compliance: [],
    metrics: { lossRatioTarget: 50, premiumGrowthPct: 5.7, writtenPremium: 1, premiumTarget: 2 },
    version: 1,
    ...overrides,
  };
}

const namex = account({ id: 1, name: 'NAMEX Tech Solutions' });
const alliance = account({
  id: 2,
  name: 'Alliance Healthcare Systems',
  segment: 'Mid-Market',
  status: 'Under review',
  line: 'Medical Malpractice',
  broker: 'Aon Risk',
  renewalDate: '2025-06-30',
  premium: 1700000,
  ratedPremium: 1900000,
  lossRatio: 38,
  appetite: 'Medium',
  triage: 165,
  winnability: 'Strong',
});
const maritime = account({
  id: 3,
  name: 'Maritime Logistics Corp',
  segment: 'Shipping/Logistics',
  line: 'Marine Cargo',
  broker: 'Marsh McLennan',
  renewalDate: '2025-09-05',
  premium: 875000,
  ratedPremium: 920000,
  lossRatio: 25,
  triage: 182,
});
const greenfield = account({
  id: 4,
  name: 'GreenField Energy Ltd',
  segment: 'Energy Sector',
  status: 'Under review',
  line: 'Environmental Liability',
  broker: 'Aon Risk',
  renewalDate: '2025-07-22',
  premium: 1200000,
  ratedPremium: 1400000,
  lossRatio: 67,
  appetite: 'Cautious',
  triage: 158,
  winnability: 'Medium',
});

/** Stands in for the Account page, which the name and "Open account" lead to. */
@Component({ selector: 'app-test-account', template: '' })
class TestAccount {}

/** Stands in for the routes of the account dialog (T-39), which "Edit" leads to. */
@Component({ selector: 'app-test-dialog-route', template: '' })
class TestDialogRoute {}

/** The role store with a role, as the avatar menu would have set it. */
function asRole(role: Role) {
  return { provide: RoleStore, useValue: { role: signal(role).asReadonly() } };
}

async function renderTable(rows: readonly Account[], sort: AccountSort | null = null) {
  return render(MyAccountsTable, {
    providers: [provideTestTranslations()],
    routes: [{ path: 'accounts/:id', component: TestAccount }],
    inputs: { groups: [{ value: null, accounts: rows }], sort },
  });
}

async function renderGrouped(groups: readonly AccountGroup[]) {
  return render(MyAccountsTable, {
    providers: [provideTestTranslations()],
    routes: [{ path: 'accounts/:id', component: TestAccount }],
    inputs: { groups },
  });
}

/** The row at a position, the header row being 0. */
function rowAt(index: number): HTMLElement {
  const row = screen.getAllByRole('row')[index];
  if (!row) throw new Error(`no row at ${String(index)}`);
  return row;
}

describe('MyAccountsTable', () => {
  it('AC-DASH-10 AC-A11Y-09 is a table with an accessible name and a th scope="col" for each of the 11 columns and the actions', async () => {
    await renderTable([namex]);

    const table = screen.getByRole('table', { name: 'My accounts list' });
    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((th) => th.textContent.trim())).toEqual([
      'Account name/type',
      'Line',
      'Broker',
      'Renewal date',
      'Premium',
      'Rated premium',
      'Loss ratio',
      'Appetite',
      'Status',
      'Triage',
      'Winnability',
      'Actions',
    ]);
    expect(headers.every((th) => th.tagName === 'TH' && th.getAttribute('scope') === 'col')).toBe(
      true,
    );
  });

  it('AC-MANAGE-16 shows "N/A" in the Rated premium and Loss ratio cells of an account without them', async () => {
    await renderTable([
      account({ id: 5, name: 'Bare Bones Ltd', ratedPremium: null, lossRatio: null }),
    ]);

    const cells = within(rowAt(1)).getAllByRole('cell');
    const texts = cells.map((cell) => cell.textContent.trim());
    // Premium, Rated premium and Loss ratio are the fifth to seventh cells.
    expect(texts.slice(4, 7)).toEqual(['$2.3M', 'N/A', 'N/A']);
  });

  it('AC-DASH-10 shows one row per account, under the header row', async () => {
    await renderTable([namex, alliance, maritime, greenfield]);

    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(5);
    expect(within(rowAt(1)).getByText('NAMEX Tech Solutions')).toBeTruthy();
    expect(within(rowAt(4)).getByText('GreenField Energy Ltd')).toBeTruthy();
  });

  it('AC-DASH-10 shows an account name with its segment below, then its line, broker and renewal date', async () => {
    await renderTable([alliance]);

    const cells = within(rowAt(1)).getAllByRole('cell');
    expect(cells[0]?.textContent).toContain('Alliance Healthcare Systems');
    expect(cells[0]?.textContent).toContain('Mid-Market');
    expect(cells[1]?.textContent.trim()).toBe('Medical Malpractice');
    expect(cells[2]?.textContent.trim()).toBe('Aon Risk');
    expect(cells[3]?.textContent.trim()).toBe('06/30/2025');
  });

  it('AC-DASH-11 shows premium and rated premium as compact currency, premium in the primary colour', async () => {
    await renderTable([namex, maritime]);

    const first = within(rowAt(1)).getAllByRole('cell');
    const second = within(rowAt(2)).getAllByRole('cell');
    expect(first[4]?.textContent.trim()).toBe('$2.3M');
    expect(first[5]?.textContent.trim()).toBe('$2.8M');
    expect(second[4]?.textContent.trim()).toBe('$875K');
    expect(second[5]?.textContent.trim()).toBe('$920K');
    expect(first[4]?.classList.contains('text-primary')).toBe(true);
    expect(first[5]?.classList.contains('text-primary')).toBe(false);
  });

  it('AC-DASH-11 DEC-12 shows the loss ratio in a pill coloured green below 35%, amber to 60% and red from there', async () => {
    await renderTable([namex, alliance, greenfield]);

    const pill = (row: number) =>
      within(rowAt(row)).getAllByRole('cell')[6]?.querySelector<HTMLElement>('[data-tone]');
    expect(pill(1)?.textContent.trim()).toBe('32%');
    expect(pill(1)?.dataset['tone']).toBe('success');
    expect(pill(2)?.textContent.trim()).toBe('38%');
    expect(pill(2)?.dataset['tone']).toBe('warning');
    expect(pill(3)?.textContent.trim()).toBe('67%');
    expect(pill(3)?.dataset['tone']).toBe('danger');
  });

  it('AC-DASH-11 shows the appetite as an upper-case chip', async () => {
    await renderTable([namex, alliance, greenfield]);

    const appetites = [1, 2, 3].map((row) =>
      within(rowAt(row)).getAllByRole('cell')[7]?.textContent.trim(),
    );
    expect(appetites).toEqual(['HIGH', 'MEDIUM', 'CAUTIOUS']);
    expect(within(rowAt(1)).getAllByRole('cell')[7]?.querySelector('span')?.className).toContain(
      'bg-primary-strong/30',
    );
  });

  it('AC-DASH-11 shows the status with a dot: Active in the success colour, Under review in the strong primary', async () => {
    await renderTable([namex, alliance]);

    const status = (row: number) => within(rowAt(row)).getAllByRole('cell')[8];
    expect(status(1)?.textContent.trim()).toBe('Active');
    expect(status(1)?.querySelector('[data-dot]')?.classList.contains('bg-success')).toBe(true);
    expect(status(2)?.textContent.trim()).toBe('Under review');
    expect(status(2)?.querySelector('[data-dot]')?.classList.contains('bg-primary-strong')).toBe(
      true,
    );
  });

  it('AC-DASH-11 shows the triage in an outlined pill', async () => {
    await renderTable([namex]);

    const triage = within(rowAt(1)).getAllByRole('cell')[9]?.querySelector('span');
    expect(triage?.textContent.trim()).toBe('180');
    expect(triage?.classList.contains('border-primary')).toBe(true);
  });

  it('AC-DASH-11 DEC-15 shows the winnability as an outlined chip with four decorative dots and the level name', async () => {
    await renderTable([alliance]);

    const cell = within(rowAt(1)).getAllByRole('cell')[10];
    expect(cell?.textContent.trim()).toBe('Strong');
    const dots = cell?.querySelectorAll('[data-dot]');
    expect(dots).toHaveLength(4);
    expect([...(dots ?? [])].every((dot) => dot.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('AC-DASH-18 links the account name to /accounts/<id>', async () => {
    await renderTable([namex, alliance]);

    const link = screen.getByRole('link', { name: /Alliance Healthcare Systems/ });
    expect(link.getAttribute('href')).toBe('/accounts/2');
  });

  it('AC-DASH-18 the actions menu of a row offers "Open account", which opens that account', async () => {
    const { fixture } = await renderTable([namex, alliance]);
    const user = userEvent.setup();

    await user.click(
      screen.getByRole('button', { name: 'Actions for Alliance Healthcare Systems' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Open account' }));

    await waitFor(() => {
      expect(fixture.debugElement.injector.get(Router).url).toBe('/accounts/2');
    });
  });

  it('AC-DASH-14 only the sorted column header carries aria-sort, ascending or descending', async () => {
    const view = await renderTable([namex], { field: 'premium', order: 'desc' });

    const sorted = screen.getAllByRole('columnheader').filter((th) => th.hasAttribute('aria-sort'));
    expect(sorted.map((th) => th.textContent.trim())).toEqual(['Premium']);
    expect(sorted[0]?.getAttribute('aria-sort')).toBe('descending');

    await view.rerender({
      inputs: {
        groups: [{ value: null, accounts: [namex] }],
        sort: { field: 'name', order: 'asc' },
      },
    });
    const resorted = screen
      .getAllByRole('columnheader')
      .filter((th) => th.hasAttribute('aria-sort'));
    expect(resorted.map((th) => th.textContent.trim())).toEqual(['Account name/type']);
    expect(resorted[0]?.getAttribute('aria-sort')).toBe('ascending');
  });

  it('AC-DASH-14 no column header carries aria-sort while the accounts are unsorted', async () => {
    await renderTable([namex]);

    expect(screen.getAllByRole('columnheader').some((th) => th.hasAttribute('aria-sort'))).toBe(
      false,
    );
  });
});

describe('MyAccountsTable groups', () => {
  /** What each row shows first: a group header's text, or an account's name. */
  function rowLabels(): string[] {
    return screen
      .getAllByRole('row')
      .slice(1)
      .map(
        (row) =>
          within(row).queryAllByRole('link')[0]?.textContent.trim() ?? row.textContent.trim(),
      );
  }

  it('AC-DASH-15 puts a header row with the label and the row count above the rows of each group', async () => {
    await renderGrouped([
      { value: 'Active', accounts: [namex, maritime] },
      { value: 'Under review', accounts: [alliance, greenfield] },
    ]);

    expect(rowLabels()).toEqual([
      'Active (2)',
      'NAMEX Tech Solutions',
      'Maritime Logistics Corp',
      'Under review (2)',
      'Alliance Healthcare Systems',
      'GreenField Energy Ltd',
    ]);
  });

  it('AC-DASH-15 a group header is a row header that spans every column', async () => {
    await renderGrouped([{ value: 'Active', accounts: [namex] }]);

    const header = screen.getByRole('rowheader', { name: 'Active (1)' });
    expect(header.getAttribute('scope')).toBe('rowgroup');
    expect(header.getAttribute('colspan')).toBe('12');
  });

  it('AC-DASH-15 labels an appetite group with the appetite and counts its rows', async () => {
    await renderGrouped([
      { value: 'High', accounts: [namex] },
      { value: 'Cautious', accounts: [greenfield] },
    ]);

    expect(screen.getByRole('rowheader', { name: 'High (1)' })).toBeTruthy();
    expect(screen.getByRole('rowheader', { name: 'Cautious (1)' })).toBeTruthy();
  });

  it('AC-DASH-15 labels a group the filters do not know with its own value', async () => {
    await renderGrouped([{ value: 'Dormant', accounts: [namex] }]);

    expect(screen.getByRole('rowheader', { name: 'Dormant (1)' })).toBeTruthy();
  });

  it('AC-DASH-15 shows no header row for rows that are not grouped', async () => {
    await renderGrouped([{ value: null, accounts: [namex, alliance] }]);

    expect(screen.queryAllByRole('rowheader')).toHaveLength(0);
    expect(rowLabels()).toEqual(['NAMEX Tech Solutions', 'Alliance Healthcare Systems']);
  });

  describe('the actions menu by role', () => {
    async function renderFor(role: Role) {
      const deleteRequested = vi.fn<(row: { id: number; name: string }) => void>();
      const view = await render(MyAccountsTable, {
        providers: [provideTestTranslations(), asRole(role)],
        routes: [
          { path: 'dashboard', component: TestDialogRoute },
          { path: 'dashboard/accounts/:id/edit', component: TestDialogRoute },
          { path: 'accounts/:id', component: TestAccount },
        ],
        inputs: { groups: [{ value: null, accounts: [namex, alliance] }] },
        on: { deleteRequested },
      });
      return { ...view, deleteRequested, router: view.fixture.debugElement.injector.get(Router) };
    }

    async function openMenu(name: string) {
      const user = userEvent.setup();
      await user.click(screen.getByRole('button', { name: `Actions for ${name}` }));
      const menu = await screen.findByRole('menu');
      return {
        user,
        items: within(menu)
          .getAllByRole('menuitem')
          .map((item) => item.textContent.trim()),
      };
    }

    it('AC-MANAGE-01 an underwriter\'s row menu offers "Open account", "Edit" and "Delete"', async () => {
      await renderFor('underwriter');

      const { items } = await openMenu('Alliance Healthcare Systems');

      expect(items).toEqual(['Open account', 'Edit', 'Delete']);
    });

    it('AC-MANAGE-01 a viewer\'s row menu offers only "Open account"', async () => {
      await renderFor('viewer');

      const { items } = await openMenu('Alliance Healthcare Systems');

      expect(items).toEqual(['Open account']);
    });

    it('AC-MANAGE-01 "Edit" opens /dashboard/accounts/<id>/edit and keeps the query params of My accounts', async () => {
      const { router } = await renderFor('underwriter');
      await router.navigateByUrl('/dashboard?q=all&status=Active&page=2');
      const { user } = await openMenu('Alliance Healthcare Systems');

      await user.click(screen.getByRole('menuitem', { name: 'Edit' }));

      await waitFor(() => {
        expect(router.url).toBe('/dashboard/accounts/2/edit?q=all&status=Active&page=2');
      });
    });

    it('AC-MANAGE-12 "Delete" asks for the row to be deleted, and changes nothing itself', async () => {
      const { deleteRequested, router } = await renderFor('underwriter');
      await router.navigateByUrl('/dashboard');
      const { user } = await openMenu('Alliance Healthcare Systems');

      await user.click(screen.getByRole('menuitem', { name: 'Delete' }));

      expect(deleteRequested).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ id: 2, name: 'Alliance Healthcare Systems' }),
      );
      expect(router.url).toBe('/dashboard');
    });
  });
});
