import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';
import { render, screen, waitFor, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { BASE_PATH_DEFAULT } from '@api/index';
import type { Account } from '@api/index';
import type { Role } from '@core/auth/models/role.model';
import { RoleStore } from '@core/auth/role.store';
import { NetworkStatus } from '@core/network/network-status';
import { ToastService } from '@shared/components/toast/toast.service';
import { provideTestTranslations } from '@testing/index';

import { MyAccounts } from './my-accounts.component';
import { MyAccountsStore } from './state/my-accounts.store';

const ACCOUNTS_URL = '/api/accounts?_page=1&_limit=10';

function account(id: number, name: string, overrides: Partial<Account> = {}): Account {
  return {
    id,
    name,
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

/** Stands in for the account dialog's routes (T-39), which "+ New" and "Edit" lead to. */
@Component({ selector: 'app-test-dialog-route', template: '' })
class TestDialogRoute {}

async function renderCard(role: Role = 'underwriter', startOnline = true) {
  const online = signal(startOnline);
  const show = vi.fn<ToastService['show']>().mockReturnValue(1);
  const view = await render(MyAccounts, {
    providers: [
      MyAccountsStore,
      provideTestTranslations(),
      { provide: ToastService, useValue: { show } },
      { provide: RoleStore, useValue: { role: signal(role).asReadonly() } },
      { provide: NetworkStatus, useValue: { online: online.asReadonly() } },
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
    ],
    routes: [
      { path: 'dashboard/accounts/new', component: TestDialogRoute },
      { path: 'dashboard/accounts/:id/edit', component: TestDialogRoute },
    ],
  });
  return {
    ...view,
    show,
    goOffline: () => {
      online.set(false);
      view.fixture.detectChanges();
    },
    http: view.fixture.debugElement.injector.get(HttpTestingController),
    router: view.fixture.debugElement.injector.get(Router),
  };
}

describe('MyAccounts', () => {
  it('AC-DASH-10 titles the card "My accounts" and shows the first page of accounts in its table', async () => {
    const { http } = await renderCard();

    http
      .expectOne(ACCOUNTS_URL)
      .flush([account(1, 'NAMEX Tech Solutions'), account(2, 'Alliance Healthcare Systems')]);

    const card = await screen.findByRole('region', { name: 'My accounts' });
    expect(within(card).getByRole('heading', { name: 'My accounts' })).toBeTruthy();
    await waitFor(() => {
      expect(within(card).getAllByRole('row')).toHaveLength(3);
    });
    expect(within(card).getByText('NAMEX Tech Solutions')).toBeTruthy();
  });

  it('AC-DASH-10 shows a loading state until the accounts arrive, then an error with Retry that fetches again', async () => {
    const { http } = await renderCard();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();

    http.expectOne(ACCOUNTS_URL).flush('boom', { status: 500, statusText: 'Server Error' });
    const retry = await screen.findByRole('button', { name: 'Retry' });
    await userEvent.setup().click(retry);
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);

    expect(await screen.findByText('NAMEX Tech Solutions')).toBeTruthy();
  });

  it('AC-DASH-17 leaves the address alone once the card is gone, while the Dashboard route keeps the store', async () => {
    const { http, router, fixture } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    fixture.destroy();

    await router.navigateByUrl('/dashboard/accounts/new?page=3');
    await new Promise((resolve) => setTimeout(resolve));

    http.expectNone((request) => request.url === '/api/accounts');
  });

  it('AC-DASH-12 typing in the search field refetches with q once, 300 ms after the last keystroke', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    const field = await screen.findByRole('searchbox', { name: 'Search my accounts' });

    await userEvent.setup().type(field, 'nam');
    http.expectNone((request) => request.url === '/api/accounts');

    await waitFor(
      () => {
        http.expectOne(`${ACCOUNTS_URL}&q=nam`).flush([account(1, 'NAMEX Tech Solutions')]);
      },
      { timeout: 1000 },
    );
    http.expectNone((request) => request.url === '/api/accounts');
  });

  it('AC-DASH-12 keeps the toolbar and the previous rows on screen while the next response is loading', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    const field = await screen.findByRole('searchbox', { name: 'Search my accounts' });

    await userEvent.setup().type(field, 'x');
    const pending = await waitFor(() => http.expectOne(`${ACCOUNTS_URL}&q=x`), { timeout: 1000 });

    expect(screen.getByRole('searchbox', { name: 'Search my accounts' })).toBe(field);
    expect(screen.getByText('NAMEX Tech Solutions')).toBeTruthy();
    pending.flush([]);
  });

  it('AC-DASH-13 the Filter panel refetches with status and appetite', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Filter' }));
    const panel = await screen.findByRole('dialog', { name: 'Filters' });
    expect(within(panel).getByRole('combobox', { name: 'Status' })).toBeTruthy();

    await user.click(within(panel).getByRole('combobox', { name: 'Status' }));
    const statuses = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(statuses.map((option) => option.textContent.trim())).toEqual([
      'All',
      'Active',
      'Under review',
    ]);
    await user.click(screen.getByRole('option', { name: 'Under review' }));
    await waitFor(() => {
      http.expectOne(`${ACCOUNTS_URL}&status=Under%20review`).flush([]);
    });

    await user.click(within(panel).getByRole('combobox', { name: 'Appetite' }));
    const appetites = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(appetites.map((option) => option.textContent.trim())).toEqual([
      'All',
      'High',
      'Medium',
      'Cautious',
    ]);
    await user.click(screen.getByRole('option', { name: 'High' }));
    await waitFor(() => {
      http.expectOne(`${ACCOUNTS_URL}&status=Under%20review&appetite=High`).flush([]);
    });

    await user.click(within(panel).getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'All' }));
    await waitFor(() => {
      http.expectOne(`${ACCOUNTS_URL}&appetite=High`).flush([]);
    });
  });

  it('AC-DASH-14 the Sort menu refetches with _sort and _order, and the sorted header carries aria-sort', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sort' }));
    const menu = await screen.findByRole('menu', { name: 'Sort' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .filter((item) => item.textContent.includes('Ascending'))
        .map((item) => item.textContent.replace(/\s*Ascending\s*$/, '').trim()),
    ).toEqual(['Account name', 'Renewal date', 'Premium', 'Loss ratio', 'Triage']);

    await user.click(within(menu).getByRole('menuitem', { name: 'Loss ratio Descending' }));
    await waitFor(() => {
      http.expectOne(`${ACCOUNTS_URL}&_sort=lossRatio&_order=desc`).flush([account(2, 'Alliance')]);
    });

    const header = await screen.findByRole('columnheader', { name: 'Loss ratio' });
    expect(header.getAttribute('aria-sort')).toBe('descending');
    expect(screen.getByRole('columnheader', { name: 'Premium' }).hasAttribute('aria-sort')).toBe(
      false,
    );
  });

  it('shows the Group button and "+ New" beside Filter and Sort', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);

    for (const name of ['Filter', 'Sort', 'Group', '+ New']) {
      expect(await screen.findByRole('button', { name })).toBeTruthy();
    }
  });

  it('AC-DASH-15 the Group menu offers None, Status and Appetite, and a grouping puts the rows under header rows with their counts, without a new request', async () => {
    const { http } = await renderCard();
    http
      .expectOne(ACCOUNTS_URL)
      .flush([
        account(1, 'NAMEX Tech Solutions'),
        account(2, 'Alliance Healthcare Systems', { status: 'Under review', appetite: 'Medium' }),
        account(3, 'Maritime Logistics Corp'),
      ]);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Group' }));
    const menu = await screen.findByRole('menu', { name: 'Group' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent.trim()),
    ).toEqual(['None', 'Status', 'Appetite']);
    await user.click(within(menu).getByRole('menuitem', { name: 'Status' }));

    expect(await screen.findByRole('rowheader', { name: 'Active (2)' })).toBeTruthy();
    expect(screen.getByRole('rowheader', { name: 'Under review (1)' })).toBeTruthy();
    http.expectNone((request) => request.url === '/api/accounts');

    await user.click(screen.getByRole('button', { name: 'Group' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Appetite' }));
    expect(await screen.findByRole('rowheader', { name: 'High (2)' })).toBeTruthy();
    expect(screen.getByRole('rowheader', { name: 'Medium (1)' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Group' }));
    await user.click(await screen.findByRole('menuitem', { name: 'None' }));
    await waitFor(() => {
      expect(screen.queryAllByRole('rowheader')).toHaveLength(0);
    });
    expect(screen.getAllByRole('row')).toHaveLength(4);
  });

  it('AC-DASH-16 shows "Page X of Y" from X-Total-Count below the table, and Next fetches the next page', async () => {
    const { http } = await renderCard();
    http
      .expectOne(ACCOUNTS_URL)
      .flush([account(1, 'NAMEX Tech Solutions')], { headers: { 'X-Total-Count': '23' } });
    const user = userEvent.setup();

    expect(await screen.findByText('Page 1 of 3')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Previous' }).disabled).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Next' }));
    http
      .expectOne('/api/accounts?_page=2&_limit=10')
      .flush([account(11, 'Page two account')], { headers: { 'X-Total-Count': '23' } });

    expect(await screen.findByText('Page 2 of 3')).toBeTruthy();
    expect(screen.getByText('Page two account')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Previous' }).disabled).toBe(
      false,
    );
  });

  it('AC-MANAGE-01 an underwriter has a "+ New" button, which opens /dashboard/accounts/new with the query params of My accounts', async () => {
    const { http, router } = await renderCard('underwriter');
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Filter' }));
    // The filter panel's status select is the first custom select.
    const [statusSelect] = screen.getAllByRole('combobox');
    if (!statusSelect) throw new Error('no status select');
    await user.click(statusSelect);
    await user.click(await screen.findByRole('option', { name: 'Active' }));
    http.expectOne(`${ACCOUNTS_URL}&status=Active`).flush([account(1, 'NAMEX Tech Solutions')]);
    await waitFor(() => {
      expect(router.url).toContain('status=Active');
    });

    await user.click(screen.getByRole('button', { name: '+ New' }));

    await waitFor(() => {
      expect(router.url).toBe('/dashboard/accounts/new?status=Active');
    });
  });

  it('AC-MANAGE-01 a viewer has no "+ New" button', async () => {
    const { http } = await renderCard('viewer');
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);

    expect(await screen.findByText('NAMEX Tech Solutions')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '+ New' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
  });

  describe('deleting an account', () => {
    async function openDeleteDialog() {
      const view = await renderCard();
      view.http
        .expectOne(ACCOUNTS_URL)
        .flush([
          account(1, 'NAMEX Tech Solutions'),
          account(2, 'Alliance Healthcare Systems', { version: 4 }),
        ]);
      const user = userEvent.setup();
      await user.click(
        await screen.findByRole('button', { name: 'Actions for Alliance Healthcare Systems' }),
      );
      await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
      const dialog = await screen.findByRole('alertdialog', {
        name: 'Delete Alliance Healthcare Systems?',
      });
      return { ...view, user, dialog };
    }

    it('AC-MANAGE-12 "Delete" opens an alert dialog titled with the account, warning what else goes, with focus on Cancel and a danger Delete button', async () => {
      const { dialog, http } = await openDeleteDialog();

      expect(
        within(dialog).getByText(
          "This also deletes its policies, messages and work queue items. This can't be undone.",
        ),
      ).toBeTruthy();
      const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
      await waitFor(() => {
        expect(document.activeElement).toBe(cancel);
      });
      expect(within(dialog).getByRole('button', { name: 'Delete' }).classList).toContain(
        'bg-danger',
      );
      expect(dialog.getAttribute('aria-modal')).toBe('true');
      http.expectNone('/api/accounts/2');
    });

    it('AC-MANAGE-12 Cancel closes the dialog without deleting', async () => {
      const { dialog, user, http } = await openDeleteDialog();

      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

      await waitFor(() => {
        expect(screen.queryByRole('alertdialog')).toBeNull();
      });
      http.expectNone('/api/accounts/2');
      expect(screen.getByText('Alliance Healthcare Systems')).toBeTruthy();
    });

    it('AC-MANAGE-12 Escape closes the dialog without deleting', async () => {
      const { user, http } = await openDeleteDialog();

      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(screen.queryByRole('alertdialog')).toBeNull();
      });
      http.expectNone('/api/accounts/2');
      expect(screen.getByText('Alliance Healthcare Systems')).toBeTruthy();
    });

    it('AC-MANAGE-12 a click on the backdrop leaves the dialog open (DEC-49)', async () => {
      const { user, http } = await openDeleteDialog();
      const backdrop = document.querySelector('.cdk-overlay-backdrop');
      expect(backdrop).not.toBeNull();

      await user.click(backdrop as HTMLElement);

      expect(screen.getByRole('alertdialog')).toBeTruthy();
      http.expectNone('/api/accounts/2');
    });

    it('AC-MANAGE-12 AC-MANAGE-13 Delete closes the dialog, takes the row off at once and sends DELETE /accounts/2', async () => {
      const { dialog, user, http, show } = await openDeleteDialog();

      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(screen.queryByRole('alertdialog')).toBeNull();
      });
      expect(screen.queryByText('Alliance Healthcare Systems')).toBeNull();
      expect(screen.getByText('NAMEX Tech Solutions')).toBeTruthy();
      const request = http.expectOne('/api/accounts/2');
      expect(request.request.method).toBe('DELETE');
      expect(show).not.toHaveBeenCalled();

      request.flush(null);
      await waitFor(() => {
        expect(show).toHaveBeenCalledExactlyOnceWith('dashboard.myAccounts.deleted', 'success');
      });
      http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    });

    /** Page 2 of 11 accounts, with one row, and its Delete confirmed. */
    async function confirmDeleteOfLastRow() {
      const view = await renderCard();
      view.http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')], {
        headers: { 'X-Total-Count': '11' },
      });
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: 'Next' }));
      view.http
        .expectOne('/api/accounts?_page=2&_limit=10')
        .flush([account(11, 'Eleventh Holdings')], { headers: { 'X-Total-Count': '11' } });
      await user.click(
        await screen.findByRole('button', { name: 'Actions for Eleventh Holdings' }),
      );
      await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
      await waitFor(() => {
        expect(screen.queryByRole('alertdialog')).toBeNull();
      });
      return { ...view, user };
    }

    it('AC-MANAGE-13 AC-DASH-20 deleting the last row of a page never shows "No accounts match your filters" while the delete and the previous page are on their way', async () => {
      const { http } = await confirmDeleteOfLastRow();
      expect(screen.queryByText('No accounts match your filters')).toBeNull();

      http.expectOne('/api/accounts/11').flush(null);
      const previousPage = await waitFor(() => http.expectOne(ACCOUNTS_URL));
      expect(screen.queryByText('No accounts match your filters')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();

      previousPage.flush([account(1, 'NAMEX Tech Solutions')], {
        headers: { 'X-Total-Count': '10' },
      });
      expect(await screen.findByText('NAMEX Tech Solutions')).toBeTruthy();
    });

    it('AC-MANAGE-13 AC-DASH-20 a failed delete of the last row of a page shows the row again and never the no-match message', async () => {
      const { http } = await confirmDeleteOfLastRow();
      expect(screen.queryByText('No accounts match your filters')).toBeNull();

      http.expectOne('/api/accounts/11').flush('boom', { status: 500, statusText: 'Server Error' });

      expect(await screen.findByText('Eleventh Holdings')).toBeTruthy();
      expect(screen.queryByText('No accounts match your filters')).toBeNull();
    });

    it('AC-MANAGE-13 when the request fails the row comes back', async () => {
      const { dialog, user, http } = await openDeleteDialog();
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
      http.expectOne('/api/accounts/2').flush('boom', { status: 500, statusText: 'Server Error' });

      expect(await screen.findByText('Alliance Healthcare Systems')).toBeTruthy();
    });
  });

  describe('offline', () => {
    const TOOLTIP_TEXT = "You're offline. Reconnect to make changes.";

    afterEach(() => {
      document.body.querySelector('.cdk-overlay-container')?.replaceChildren();
    });

    async function renderOffline(role: Role = 'underwriter') {
      const view = await renderCard(role, false);
      view.http
        .expectOne(ACCOUNTS_URL)
        .flush([account(1, 'NAMEX Tech Solutions'), account(2, 'Alliance Healthcare Systems')]);
      await screen.findByText('NAMEX Tech Solutions');
      return { ...view, user: userEvent.setup() };
    }

    it('AC-PWA-11 offline "+ New" is aria-disabled, shows the tooltip and opens nothing', async () => {
      const { user, router } = await renderOffline();
      const newButton = screen.getByRole('button', { name: '+ New' });
      expect(newButton.getAttribute('aria-disabled')).toBe('true');

      await user.click(newButton);
      expect(router.url).toBe('/');

      newButton.focus();
      const tooltip = await screen.findByRole('tooltip');
      expect(tooltip.textContent.trim()).toBe(TOOLTIP_TEXT);
      expect(newButton.getAttribute('aria-describedby')).toBe(tooltip.id);
    });

    it('AC-PWA-11 offline the row menu keeps "Open account" and disables "Edit" and "Delete"', async () => {
      const { user, http, router } = await renderOffline();
      await user.click(
        await screen.findByRole('button', { name: 'Actions for Alliance Healthcare Systems' }),
      );

      const edit = await screen.findByRole('menuitem', { name: 'Edit' });
      const remove = screen.getByRole('menuitem', { name: 'Delete' });
      expect(edit.getAttribute('aria-disabled')).toBe('true');
      expect(remove.getAttribute('aria-disabled')).toBe('true');
      expect(
        screen.getByRole('menuitem', { name: 'Open account' }).getAttribute('aria-disabled'),
      ).toBeNull();

      await user.click(edit);
      await user.click(remove);
      expect(router.url).toBe('/');
      expect(screen.queryByRole('alertdialog')).toBeNull();
      http.expectNone((request) => request.method !== 'GET');
    });

    it('AC-PWA-11 going offline disables "+ New" at once', async () => {
      const { http, goOffline, router } = await renderCard();
      const user = userEvent.setup();
      http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
      const newButton = await screen.findByRole('button', { name: '+ New' });
      expect(newButton.getAttribute('aria-disabled')).toBeNull();

      goOffline();
      expect(newButton.getAttribute('aria-disabled')).toBe('true');
      await user.click(newButton);
      expect(router.url).toBe('/');
    });

    it('AC-PWA-11 AC-PWA-09 a delete dialog that is open when the connection drops stays open with Delete disabled and sends nothing', async () => {
      const view = await renderCard();
      view.http
        .expectOne(ACCOUNTS_URL)
        .flush([account(2, 'Alliance Healthcare Systems', { version: 4 })]);
      const user = userEvent.setup();
      await user.click(
        await screen.findByRole('button', { name: 'Actions for Alliance Healthcare Systems' }),
      );
      await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
      const dialog = await screen.findByRole('alertdialog');

      view.goOffline();

      const confirm = within(dialog).getByRole('button', { name: 'Delete' });
      expect(confirm.getAttribute('aria-disabled')).toBe('true');
      await user.click(confirm);
      expect(screen.queryByRole('alertdialog')).not.toBeNull();
      expect(screen.getByText('Alliance Healthcare Systems', { selector: 'a' })).toBeTruthy();
      view.http.expectNone((request) => request.method !== 'GET');
      expect(
        within(dialog).getByRole('button', { name: 'Cancel' }).getAttribute('aria-disabled'),
      ).toBeNull();
    });
  });

  it('AC-DASH-20 with no match it says so and "Clear filters" resets the search, the filters and the page', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    const user = userEvent.setup();

    const field = await screen.findByRole<HTMLInputElement>('searchbox', {
      name: 'Search my accounts',
    });
    await user.type(field, 'zzz');
    await waitFor(
      () => {
        http.expectOne(`${ACCOUNTS_URL}&q=zzz`).flush([], { headers: { 'X-Total-Count': '0' } });
      },
      { timeout: 1000 },
    );

    expect(await screen.findByText('No accounts match your filters')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);

    expect(await screen.findByText('NAMEX Tech Solutions')).toBeTruthy();
    expect(screen.queryByText('No accounts match your filters')).toBeNull();
    expect(field.value).toBe('');
  });

  it('AC-DASH-20 shows no empty message while the first accounts are loading or when there are some', async () => {
    const { http } = await renderCard();
    expect(screen.queryByText('No accounts match your filters')).toBeNull();

    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);

    expect(await screen.findByText('NAMEX Tech Solutions')).toBeTruthy();
    expect(screen.queryByText('No accounts match your filters')).toBeNull();
  });

  it('AC-UI-21 AC-TEST-10 marks its loading section and sketches rows while the first accounts load', async () => {
    const { container } = await renderCard();

    const section = container.querySelector('[data-loading-section="my-accounts"]');
    expect(section?.querySelector('[data-skeleton-row]')).not.toBeNull();
    expect(section?.querySelector('[data-skeleton-line]')).toBeNull();
  });
});
