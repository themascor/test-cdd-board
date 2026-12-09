import { render, screen, within } from '@testing-library/angular';

import { ChartTable } from './chart-table.component';
import type { ChartTableRow } from './models/chart-table.model';

const ROWS: ChartTableRow[] = [
  { id: 'a', label: 'Your score', valueText: '82%' },
  { id: 'b', label: 'Market Avg', valueText: '68%' },
];

async function renderTable(rows: readonly ChartTableRow[] = ROWS) {
  return render(ChartTable, {
    inputs: {
      caption: 'Position',
      labelHeader: 'Measure',
      valueHeader: 'Score',
      rows,
    },
  });
}

describe('ChartTable', () => {
  it('AC-CHART-02 is a table named by its caption', async () => {
    await renderTable();

    expect(screen.getByRole('table', { name: 'Position' })).toBeTruthy();
  });

  it('AC-CHART-02 AC-A11Y-09 heads its two columns with th scope="col"', async () => {
    await renderTable();
    const headers = screen.getAllByRole('columnheader');

    expect(headers.map((header) => header.textContent.trim())).toEqual(['Measure', 'Score']);
    expect(headers.map((header) => header.getAttribute('scope'))).toEqual(['col', 'col']);
  });

  it('AC-CHART-02 lists every value, one row each, in the given order', async () => {
    await renderTable();
    const body = screen.getAllByRole('rowgroup')[1];
    if (!body) throw new Error('the table has no body');

    const rows = within(body)
      .getAllByRole('row')
      .map((row) => [...row.querySelectorAll('th, td')].map((cell) => cell.textContent.trim()));
    expect(rows).toEqual([
      ['Your score', '82%'],
      ['Market Avg', '68%'],
    ]);
  });

  it('AC-CHART-02 is visually hidden but stays in the accessibility tree', async () => {
    const { container } = await renderTable();

    expect(container.querySelector('app-chart-table')?.classList.contains('sr-only')).toBe(true);
    expect(screen.getByRole('table', { name: 'Position' })).toBeTruthy();
  });

  it('AC-CHART-02 shows an empty body for no values', async () => {
    await renderTable([]);

    expect(screen.getByRole('table', { name: 'Position' })).toBeTruthy();
    expect(screen.queryAllByRole('row')).toHaveLength(1);
  });
});
