import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { NEVER, of } from 'rxjs';

import { BASE_PATH_DEFAULT, type Account } from '@api/index';
import type { Role } from '@core/auth/models/role.model';
import { RoleStore } from '@core/auth/role.store';
import { ReferenceDataService } from '@core/data/reference-data.service';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';
import { IconFiles } from '@shared/components/icon/icon-files.service';
import { ToastService } from '@shared/components/toast/toast.service';
import { provideTestTranslations } from '@testing/index';

import { DASHBOARD_ROUTES as routes } from './dashboard.routes';
import { MyAccountsStore } from '@features/dashboard/my-accounts/state/my-accounts.store';

const OPTIONS = {
  segments: ['Mid-Market'],
  lines: ['Property'],
  brokers: ['Marsh'],
  underwriters: ['Dana Lee'],
  stages: ['Submitted', 'Quote'],
};

const ACME: Account = {
  id: 7,
  version: 3,
  name: 'Acme Corp',
  segment: 'Mid-Market',
  status: 'Under review',
  owner: 1,
  line: 'Property',
  broker: 'Marsh',
  renewalDate: '2030-01-31',
  premium: 125000,
  ratedPremium: 130000,
  lossRatio: 22.5,
  appetite: 'Cautious',
  triage: 42,
  winnability: 'Weak',
  address: { line1: '1 Main St', line2: 'Springfield' },
  accountNumber: '12345',
  underwriter: 'Dana Lee',
  logoUrl: null,
  stage: 'Quote',
  compliance: [],
  metrics: { lossRatioTarget: 0, premiumGrowthPct: 0, writtenPremium: 0, premiumTarget: 0 },
};

function setup(role: Role) {
  const show = vi.fn<ToastService['show']>().mockReturnValue(1);
  TestBed.configureTestingModule({
    providers: [
      provideLocationMocks(),
      provideRouter([{ path: 'dashboard', loadChildren: () => routes }]),
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: RoleStore, useValue: { role: signal(role).asReadonly() } },
      { provide: ToastService, useValue: { show } },
      {
        provide: ReferenceDataService,
        useValue: {
          latestNews$: NEVER,
          portfolioGoals$: NEVER,
          workQueue$: NEVER,
          session$: of({ id: 1, name: 'Arthur', initials: 'AR' }),
        },
      },
      // The select's chevron is an icon; its file is not under test.
      { provide: IconFiles, useValue: { load: () => of('<svg></svg>') } },
    ],
  });
  const router = TestBed.inject(Router);
  // The router follows the browser's Back button, as it does once the app has started.
  router.setUpLocationChangeListener();
  return {
    show,
    http: TestBed.inject(HttpTestingController),
    router,
    harness: RouterTestingHarness.create(),
  };
}

describe('dashboard routes', () => {
  it('AD-20 provide the My accounts store, so the dialog and the card share one instance', () => {
    expect(routes[0]?.providers).toContain(MyAccountsStore);
  });

  it('AC-MANAGE-02 /dashboard/accounts/new opens the "New account" dialog over the Dashboard', async () => {
    const { harness, router } = setup('underwriter');

    await (await harness).navigateByUrl('/dashboard/accounts/new');

    expect(await screen.findByRole('dialog', { name: 'New account' })).toBeTruthy();
    expect(router.url).toBe('/dashboard/accounts/new');
    expect(document.querySelector('app-my-accounts')).not.toBeNull();
  });

  it('AC-MANAGE-02 AC-MANAGE-04 /dashboard/accounts/7/edit loads the account without the error toast and fills the form with it', async () => {
    const { harness, http } = setup('underwriter');

    await (await harness).navigateByUrl('/dashboard/accounts/7/edit');
    const request = http.expectOne('/api/accounts/7');
    expect(request.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    request.flush({ ...ACME });

    expect(await screen.findByRole('dialog', { name: 'Edit account' })).toBeTruthy();
    http.match('/api/accountOptions').forEach((options) => {
      options.flush(OPTIONS);
    });
    expect(screen.getByLabelText<HTMLInputElement>('Account name').value).toBe('Acme Corp');
  });

  it('AC-MANAGE-04 an account that is not found shows the toast "Account not found" and goes back to /dashboard', async () => {
    const { harness, http, show, router } = setup('underwriter');

    await (await harness).navigateByUrl('/dashboard/accounts/99/edit');
    http.expectOne('/api/accounts/99').flush('missing', { status: 404, statusText: 'Not Found' });

    await vi.waitFor(() => {
      expect(router.url).toBe('/dashboard');
    });
    expect(show).toHaveBeenCalledWith('dashboard.myAccounts.accountDialog.notFound', 'error');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('AC-MANAGE-03 sends a viewer from the new account URL to /dashboard with the toast', async () => {
    const { harness, show, router } = setup('viewer');

    await (await harness).navigateByUrl('/dashboard/accounts/new');

    expect(router.url).toBe('/dashboard');
    expect(show).toHaveBeenCalledWith(
      'dashboard.myAccounts.accountDialog.underwritersOnly',
      'error',
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('AC-MANAGE-03 sends a viewer from the edit account URL to /dashboard with the same toast', async () => {
    const { harness, http, show, router } = setup('viewer');

    await (await harness).navigateByUrl('/dashboard/accounts/7/edit');

    expect(router.url).toBe('/dashboard');
    expect(show).toHaveBeenCalledWith(
      'dashboard.myAccounts.accountDialog.underwritersOnly',
      'error',
    );
    http.expectNone('/api/accounts/7');
  });

  it("AC-MANAGE-02 Cancel closes the dialog and returns to /dashboard with My accounts' query params unchanged", async () => {
    const { harness, router } = setup('underwriter');
    const page = await harness;
    await page.navigateByUrl('/dashboard?page=2&q=nam');
    await page.navigateByUrl('/dashboard/accounts/new?page=2&q=nam');
    await screen.findByRole('dialog', { name: 'New account' });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }));

    await vi.waitFor(() => {
      expect(router.url).toBe('/dashboard?page=2&q=nam');
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
