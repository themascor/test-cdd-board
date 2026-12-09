import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateService } from '@ngx-translate/core';

import type { Role } from '@core/auth/models/role.model';
import { RoleStore } from '@core/auth/role.store';
import { ToastService } from '@shared/components/toast/toast.service';
import { provideTestTranslations } from '@testing/index';

import { underwriterGuard } from './underwriter.guard';

@Component({ template: '' })
class Page {}

async function setup(role: Role) {
  TestBed.configureTestingModule({
    providers: [
      provideTestTranslations(),
      { provide: RoleStore, useValue: { role: signal(role) } },
      provideRouter([
        { path: 'home', component: Page },
        {
          path: 'shelves/:shelfId',
          component: Page,
          children: [
            {
              path: 'books/new',
              component: Page,
              canActivate: [
                underwriterGuard({
                  redirectTo: () => '/home',
                  toastKey: 'dashboard.myAccounts.accountDialog.underwritersOnly',
                }),
              ],
            },
            {
              path: 'books/:bookId/edit',
              component: Page,
              canActivate: [
                underwriterGuard({
                  redirectTo: (route) => `/shelves/${route.parent?.paramMap.get('shelfId') ?? ''}`,
                  toastKey: 'policy.dialog.underwritersOnly',
                }),
              ],
            },
          ],
        },
      ]),
    ],
  });
  return {
    harness: await RouterTestingHarness.create(),
    router: TestBed.inject(Router),
    toasts: TestBed.inject(ToastService),
    translate: TestBed.inject(TranslateService),
  };
}

describe('underwriterGuard', () => {
  it('AC-MANAGE-03 AC-POL-03 lets an underwriter into the route', async () => {
    const { harness, router, toasts } = await setup('underwriter');

    await harness.navigateByUrl('/shelves/3/books/new');

    expect(router.url).toBe('/shelves/3/books/new');
    expect(toasts.toasts()).toEqual([]);
  });

  it('AC-MANAGE-03 AC-POL-03 sends a viewer to the redirect target with the toast of its key', async () => {
    const { harness, router, toasts, translate } = await setup('viewer');

    await harness.navigateByUrl('/shelves/3/books/new');

    expect(router.url).toBe('/home');
    expect(
      toasts.toasts().map((toast) => [translate.instant(toast.messageKey) as string, toast.kind]),
    ).toEqual([['Only underwriters can edit accounts', 'error']]);
  });

  it('AC-MANAGE-03 AC-POL-03 works out the redirect target from the route the viewer tried to open', async () => {
    const { harness, router, toasts, translate } = await setup('viewer');

    await harness.navigateByUrl('/shelves/12/books/7/edit');

    expect(router.url).toBe('/shelves/12');
    expect(toasts.toasts().map((toast) => translate.instant(toast.messageKey) as string)).toEqual([
      'Only underwriters can edit policies',
    ]);
  });
});
