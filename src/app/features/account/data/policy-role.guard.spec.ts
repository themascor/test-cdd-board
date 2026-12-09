import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateService } from '@ngx-translate/core';

import { RoleStore } from '../../../core/auth/role.store';
import type { Role } from '../../../core/auth/models/role.model';
import { ToastService } from '../../../shared/components/toast/toast.service';
import { provideTestTranslations } from '../../../../testing';
import { policyRoleGuard } from './policy-role.guard';
import { Component } from '@angular/core';

@Component({ template: '' })
class Page {}

async function setup(role: Role) {
  TestBed.configureTestingModule({
    providers: [
      provideTestTranslations(),
      { provide: RoleStore, useValue: { role: signal(role) } },
      provideRouter([
        {
          path: 'accounts/:id',
          component: Page,
          children: [
            { path: 'policies/new', component: Page, canActivate: [policyRoleGuard] },
            { path: 'policies/:policyId/edit', component: Page, canActivate: [policyRoleGuard] },
          ],
        },
      ]),
    ],
  });
  return {
    harness: await RouterTestingHarness.create(),
    router: TestBed.inject(Router),
    toasts: TestBed.inject(ToastService),
  };
}

describe('policyRoleGuard', () => {
  it('AC-POL-03 lets an underwriter into the new policy route', async () => {
    const { harness, router, toasts } = await setup('underwriter');

    await harness.navigateByUrl('/accounts/3/policies/new');

    expect(router.url).toBe('/accounts/3/policies/new');
    expect(toasts.toasts()).toEqual([]);
  });

  it('AC-POL-03 lets an underwriter into the edit policy route', async () => {
    const { harness, router } = await setup('underwriter');

    await harness.navigateByUrl('/accounts/3/policies/7/edit');

    expect(router.url).toBe('/accounts/3/policies/7/edit');
  });

  it('AC-POL-03 sends a viewer from the new policy route to /accounts/3 with the toast', async () => {
    const { harness, router, toasts } = await setup('viewer');
    const translate = TestBed.inject(TranslateService);

    await harness.navigateByUrl('/accounts/3/policies/new');

    expect(router.url).toBe('/accounts/3');
    expect(
      toasts.toasts().map((toast) => [translate.instant(toast.messageKey) as string, toast.kind]),
    ).toEqual([['Only underwriters can edit policies', 'error']]);
  });

  it('AC-POL-03 sends a viewer from the edit policy route to the account of the URL', async () => {
    const { harness, router } = await setup('viewer');

    await harness.navigateByUrl('/accounts/12/policies/7/edit');

    expect(router.url).toBe('/accounts/12');
  });
});
