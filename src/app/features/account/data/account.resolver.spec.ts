import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateService } from '@ngx-translate/core';

import { BASE_PATH_DEFAULT } from '../../../api/generated';
import { SKIP_ERROR_TOAST } from '../../../core/http/error-toast/error-toast.tokens';
import { ToastService } from '../../../shared/components/toast/toast.service';
import { provideTestTranslations } from '../../../../testing';
import { accountResolver } from './account.resolver';
import { MARITIME_LOGISTICS } from './account.fixture';

@Component({ template: '' })
class Page {}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      provideRouter([
        { path: 'accounts/:id', component: Page, resolve: { account: accountResolver } },
        { path: 'dashboard', component: Page },
      ]),
    ],
  });
  return {
    http: TestBed.inject(HttpTestingController),
    router: TestBed.inject(Router),
    toasts: TestBed.inject(ToastService),
    harness: RouterTestingHarness.create(),
  };
}

describe('accountResolver', () => {
  it('AC-ACCT-01 loads GET /accounts/:id before the route activates, and puts the account in the route data', async () => {
    const { http, router, harness } = setup();

    const navigation = (await harness).navigateByUrl('/accounts/3');
    const request = await vi.waitFor(() => http.expectOne('/api/accounts/3'));
    expect(router.url).toBe('/');
    request.flush(MARITIME_LOGISTICS);
    await navigation;

    expect(router.url).toBe('/accounts/3');
    expect(router.routerState.snapshot.root.firstChild?.data['account']).toEqual(
      MARITIME_LOGISTICS,
    );
  });

  it('AC-ACCT-01 opts the request out of the error toast, which it shows itself (AD-12)', async () => {
    const { http, harness } = setup();

    const navigation = (await harness).navigateByUrl('/accounts/3');
    const request = await vi.waitFor(() => http.expectOne('/api/accounts/3'));
    request.flush(MARITIME_LOGISTICS);
    await navigation;

    expect(request.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
  });

  it('AC-ACCT-01 on 404 navigates to /dashboard and shows the error toast "Account not found"', async () => {
    const { http, router, toasts, harness } = setup();
    const translate = TestBed.inject(TranslateService);

    const navigation = (await harness).navigateByUrl('/accounts/999');
    const request = await vi.waitFor(() => http.expectOne('/api/accounts/999'));
    request.flush({}, { status: 404, statusText: 'Not Found' });
    await navigation;

    expect(router.url).toBe('/dashboard');
    expect(toasts.toasts().map((toast) => toast.kind)).toEqual(['error']);
    expect(toasts.toasts().map((toast) => translate.instant(toast.messageKey) as string)).toEqual([
      'Account not found',
    ]);
  });

  it('AC-ACCT-01 an id that is not a number is not found: it makes no request', async () => {
    const { http, router, toasts, harness } = setup();

    await (await harness).navigateByUrl('/accounts/abc');

    http.expectNone('/api/accounts/abc');
    expect(router.url).toBe('/dashboard');
    expect(toasts.toasts()).toHaveLength(1);
  });

  it('AC-ACCT-01 on a server failure (the error toast being off for this request) it shows the server error toast and goes to /dashboard', async () => {
    const { http, router, toasts, harness } = setup();
    const translate = TestBed.inject(TranslateService);

    const navigation = (await harness).navigateByUrl('/accounts/3');
    const request = await vi.waitFor(() => http.expectOne('/api/accounts/3'));
    request.flush({}, { status: 500, statusText: 'Server Error' });
    await navigation;

    expect(router.url).toBe('/dashboard');
    expect(toasts.toasts().map((toast) => translate.instant(toast.messageKey) as string)).toEqual([
      'Something went wrong. Try again.',
    ]);
  });
});
