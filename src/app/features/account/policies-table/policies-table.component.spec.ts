import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { render, screen, waitFor, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { BASE_PATH_DEFAULT, type Policy } from '@api/index';
import type { Role } from '@core/auth/models/role.model';
import { RoleStore } from '@core/auth/role.store';
import { NetworkStatus } from '@core/network/network-status';
import { provideTestTranslations } from '@testing/index';

import { skeletonShapeOf } from '../data/skeleton-shape.fixture';
import { DESIGN_POLICIES, MARITIME_LOGISTICS } from '../data/account.fixture';
import { AccountStore } from '../state/account.store';
import { PoliciesTable } from './policies-table.component';
import { PoliciesTableStore } from './state/policies-table.store';

const POLICIES_URL = '/api/policies?accountId=3';

@Component({ template: '' })
class Stub {}

async function renderTable(role: Role = 'underwriter', startOnline = true) {
  const online = signal(startOnline);
  const view = await render(PoliciesTable, {
    providers: [
      provideRouter([
        { path: 'policies/new', component: Stub },
        { path: 'policies/:policyId/edit', component: Stub },
      ]),
      { provide: RoleStore, useValue: { role: signal(role) } },
      { provide: NetworkStatus, useValue: { online: online.asReadonly() } },
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: AccountStore, useValue: { account: signal(MARITIME_LOGISTICS) } },
      // The Account routes provide it, so that the table and the policy dialog share one (AD-20).
      PoliciesTableStore,
    ],
  });
  return {
    ...view,
    http: view.fixture.debugElement.injector.get(HttpTestingController),
    goOffline: () => {
      online.set(false);
      view.fixture.detectChanges();
    },
  };
}

/** Renders the table and answers its request with the design's four policies. */
async function renderLoaded(
  policies: readonly Policy[] = DESIGN_POLICIES,
  role: Role = 'underwriter',
  startOnline = true,
) {
  const view = await renderTable(role, startOnline);
  view.http.expectOne(POLICIES_URL).flush(policies);
  await screen.findByRole('table', { name: 'Policies' });
  return view;
}

/** The table's row at an index, the header row being 0. */
function rowAt(index: number): HTMLElement {
  const row = screen.getAllByRole('row')[index];
  if (!row) throw new Error(`The table has no row ${String(index)}`);
  return row;
}

/** One of the design's four policies. */
function policy(index: number): Policy {
  const found = DESIGN_POLICIES[index];
  if (!found) throw new Error(`The design has no policy ${String(index)}`);
  return found;
}

/** The text of each cell of a row, trimmed. */
function cellTexts(row: HTMLElement): string[] {
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent.replace(/\s+/g, ' ').trim());
}

describe('PoliciesTable', () => {
  it('AC-ACCT-19 titles the section "Policies" and names its table', async () => {
    await renderLoaded();

    const section = screen.getByRole('region', { name: 'Policies' });
    expect(within(section).getByRole('heading', { name: 'Policies', level: 2 })).toBeTruthy();
    expect(within(section).getByRole('table', { name: 'Policies' })).toBeTruthy();
  });

  it('AC-ACCT-19 AC-A11Y-09 shows the columns in order under th scope="col" headers', async () => {
    await renderLoaded();

    const headers = screen.getAllByRole('columnheader');
    expect(headers.map((header) => header.textContent.trim())).toEqual([
      'Line',
      'Eff. date',
      'Exp. date',
      'Status',
      'Expiring tech',
      'Expiring premium',
      'Renewal to tech',
      'Renewal tech',
      'Renewal premium',
      'Rate change',
      'Loss ratio',
      'Actions',
    ]);
    expect(headers.every((header) => header.getAttribute('scope') === 'col')).toBe(true);
  });

  it('AC-ACCT-19 keeps the header row in view with a sticky header', async () => {
    await renderLoaded();

    for (const header of screen.getAllByRole('columnheader')) {
      expect(header.classList.contains('sticky')).toBe(true);
    }
  });

  it('AC-ACCT-19 shows a policy with its line and number, its dates, status and money columns', async () => {
    await renderLoaded();

    const first = rowAt(1);
    expect(cellTexts(first).slice(0, 9)).toEqual([
      'Marine Cargo 17030212',
      '6/30/2026',
      '6/30/2027',
      'Active',
      '$587,500',
      '$605,000',
      '$610,000',
      '$620,000',
      '$625,000',
    ]);
  });

  it('AC-ACCT-19 shows "Pending" for a date a policy does not have yet', async () => {
    await renderLoaded();

    const pending = rowAt(3);
    expect(cellTexts(pending).slice(0, 4)).toEqual([
      'Workers Comp 9182371',
      'Pending',
      'Pending',
      'Pending',
    ]);
  });

  it("AC-ACCT-19 draws each line's icon and gives a status dot to the status", async () => {
    const { container } = await renderLoaded();

    const first = rowAt(1);
    expect(within(first).getByText('Marine Cargo')).toBeTruthy();
    expect(container.querySelectorAll('tbody app-icon')).not.toHaveLength(0);
    expect(container.querySelectorAll('tbody app-status-dot').length).toBeGreaterThanOrEqual(4);
  });

  it('AC-ACCT-20 shows each rate change with one decimal, and "N/A" without an expiring premium', async () => {
    await renderLoaded();

    const rates = screen
      .getAllByRole('row')
      .slice(1, 5)
      .map((row) => cellTexts(row)[9]);
    expect(rates).toEqual(['3.3%', '6.1%', 'N/A', '10.0%']);
  });

  it('AC-ACCT-20 colours a rate change of 5% or more with the danger colour', async () => {
    await renderLoaded();

    const rate = (text: string) => screen.getByText(text);
    expect(rate('3.3%').classList.contains('text-danger')).toBe(false);
    expect(rate('6.1%').classList.contains('text-danger')).toBe(true);
    expect(rate('10.0%').classList.contains('text-danger')).toBe(true);
  });

  it('AC-ACCT-20 shows the loss ratio as a pill coloured by DEC-12, and "N/A" when there is none', async () => {
    await renderLoaded();

    expect(screen.getByText('22%').getAttribute('data-tone')).toBe('success');
    expect(screen.getByText('55%').getAttribute('data-tone')).toBe('warning');
    expect(screen.getByText('78%').getAttribute('data-tone')).toBe('danger');
    expect(cellTexts(rowAt(3))[10]).toBe('N/A');
  });

  it('AC-ACCT-21 ends with a TOTAL (N) row that sums the money columns', async () => {
    await renderLoaded();

    const rows = screen.getAllByRole('row');
    const total = rowAt(rows.length - 1);
    expect(cellTexts(total)).toEqual([
      'TOTAL (4)',
      '$992,500',
      '$1,020,000',
      '$1,121,000',
      '$1,137,500',
      '$1,150,000',
      '5.4%',
      '41.7%',
      '',
    ]);
  });

  it('AC-ACCT-21 counts the policies shown in the TOTAL row', async () => {
    await renderLoaded([policy(0)]);

    expect(screen.getByText('TOTAL (1)')).toBeTruthy();
  });

  it('AC-UI-21 AC-TEST-10 the loading Policies table is a rows skeleton marked policies-table', async () => {
    const { container } = await renderTable();

    expect(skeletonShapeOf(container, 'policies-table')).toBe('rows');
  });

  it('AC-ACCT-19 shows a loading state until the policies arrive, then an error with Retry that fetches again', async () => {
    const { http } = await renderTable();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();

    http.expectOne(POLICIES_URL).flush('boom', { status: 500, statusText: 'Server Error' });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Retry' }));
    http.expectOne(POLICIES_URL).flush(DESIGN_POLICIES);

    expect(await screen.findByRole('table', { name: 'Policies' })).toBeTruthy();
  });

  it('AC-ACCT-19 says so when no policy matches, and keeps the toolbar', async () => {
    const { http } = await renderTable();
    http.expectOne(POLICIES_URL).flush([]);

    expect(await screen.findByText('No policies match.')).toBeTruthy();
    expect(screen.getByRole('searchbox', { name: 'Search policies' })).toBeTruthy();
  });

  it('AC-ACCT-22 offers Search, Filter and Group, without Sort', async () => {
    await renderLoaded();

    expect(screen.getByRole('searchbox', { name: 'Search policies' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Group' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sort' })).toBeNull();
  });

  describe('by role', () => {
    it('AC-POL-01 shows an underwriter "+ New" and an actions button on each row', async () => {
      await renderLoaded();

      expect(screen.getByRole('button', { name: '+ New' })).toBeTruthy();
      expect(screen.getAllByRole('button', { name: /^Actions for policy / })).toHaveLength(4);
    });

    it('AC-POL-01 shows a viewer neither "+ New" nor a row actions menu', async () => {
      await renderLoaded(DESIGN_POLICIES, 'viewer');

      expect(screen.queryByRole('button', { name: '+ New' })).toBeNull();
      expect(screen.queryByRole('button', { name: /^Actions for policy / })).toBeNull();
    });

    it('AC-POL-01 AC-POL-02 "+ New" opens policies/new', async () => {
      const { fixture } = await renderLoaded();

      await userEvent.setup().click(screen.getByRole('button', { name: '+ New' }));

      await waitFor(() => {
        expect(fixture.debugElement.injector.get(Router).url).toBe('/policies/new');
      });
    });

    it('AC-POL-01 AC-POL-02 the row menu offers "Edit", which opens that policy at policies/:policyId/edit', async () => {
      const { fixture } = await renderLoaded();
      const user = userEvent.setup();

      await user.click(
        screen.getByRole('button', { name: `Actions for policy ${policy(1).policyNo}` }),
      );
      await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));

      await waitFor(() => {
        expect(fixture.debugElement.injector.get(Router).url).toBe(
          `/policies/${String(policy(1).id)}/edit`,
        );
      });
    });
  });

  describe('offline', () => {
    afterEach(() => {
      document.body.querySelector('.cdk-overlay-container')?.replaceChildren();
    });

    it('AC-PWA-11 offline "+ New" is aria-disabled, shows the tooltip and opens nothing', async () => {
      const { fixture } = await renderLoaded(DESIGN_POLICIES, 'underwriter', false);
      const newButton = screen.getByRole('button', { name: '+ New' });
      expect(newButton.getAttribute('aria-disabled')).toBe('true');

      await userEvent.setup().click(newButton);
      expect(fixture.debugElement.injector.get(Router).url).toBe('/');

      newButton.focus();
      const tooltip = await screen.findByRole('tooltip');
      expect(tooltip.textContent.trim()).toBe("You're offline. Reconnect to make changes.");
      expect(newButton.getAttribute('aria-describedby')).toBe(tooltip.id);
    });

    it('AC-PWA-11 offline the row menu\'s "Edit" is aria-disabled and opens nothing', async () => {
      const { fixture, http } = await renderLoaded(DESIGN_POLICIES, 'underwriter', false);
      const user = userEvent.setup();

      await user.click(
        screen.getByRole('button', { name: `Actions for policy ${policy(1).policyNo}` }),
      );
      const edit = await screen.findByRole('menuitem', { name: 'Edit' });
      expect(edit.getAttribute('aria-disabled')).toBe('true');
      await user.click(edit);

      expect(fixture.debugElement.injector.get(Router).url).toBe('/');
      http.expectNone((request) => request.method !== 'GET');
    });

    it('AC-PWA-11 going offline disables "+ New" at once', async () => {
      const { goOffline } = await renderLoaded();
      const newButton = screen.getByRole('button', { name: '+ New' });
      expect(newButton.getAttribute('aria-disabled')).toBeNull();

      goOffline();

      expect(newButton.getAttribute('aria-disabled')).toBe('true');
    });
  });

  it('AC-ACCT-22 typing in the search field refetches with q, 300 ms after the last keystroke', async () => {
    const { http } = await renderLoaded();

    await userEvent.setup().type(screen.getByRole('searchbox', { name: 'Search policies' }), 'um');
    http.expectNone((request) => request.url === '/api/policies' && request.params.has('q'));

    await waitFor(
      () => {
        http.expectOne(`${POLICIES_URL}&q=um`).flush([policy(3)]);
      },
      { timeout: 1000 },
    );
    expect(await screen.findByText('TOTAL (1)')).toBeTruthy();
  });

  it('AC-ACCT-22 the Filter panel offers the statuses All, Active and Pending and refetches with status', async () => {
    const { http } = await renderLoaded();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Filter' }));
    const panel = await screen.findByRole('dialog', { name: 'Filters' });
    await user.click(within(panel).getByRole('combobox', { name: 'Status' }));
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(options.map((option) => option.textContent.trim())).toEqual([
      'All',
      'Active',
      'Pending',
    ]);
    await user.click(screen.getByRole('option', { name: 'Pending' }));

    await waitFor(() => {
      http.expectOne(`${POLICIES_URL}&status=Pending`).flush([policy(2)]);
    });
  });

  it('AC-ACCT-22 the Group menu offers None, Status and Line, and groups the rows under headers with their count', async () => {
    await renderLoaded();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Group' }));
    const menu = await screen.findByRole('menu', { name: 'Group' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent.trim()),
    ).toEqual(['None', 'Status', 'Line']);

    await user.click(within(menu).getByRole('menuitem', { name: 'Status' }));

    const headers = screen
      .getAllByRole('rowheader')
      .map((header) => header.textContent.replace(/\s+/g, ' ').trim());
    expect(headers).toEqual(['Active (3)', 'Pending (1)']);
    expect(screen.getByText('TOTAL (4)')).toBeTruthy();
  });

  it('AC-ACCT-22 shows no group headers once grouping is set back to None', async () => {
    await renderLoaded();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Group' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Line' }));
    expect(screen.getAllByRole('rowheader')).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: 'Group' }));
    await user.click(await screen.findByRole('menuitem', { name: 'None' }));
    expect(screen.queryAllByRole('rowheader')).toHaveLength(0);
  });
});
