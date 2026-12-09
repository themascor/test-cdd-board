import { render, screen, within } from '@testing-library/angular';

import type { Account } from '../../../../api/generated';
import { provideTestTranslations } from '../../../../../testing';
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

async function renderTable(rows: readonly Account[]) {
  return render(MyAccountsTable, {
    providers: [provideTestTranslations()],
    inputs: { rows },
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
});
