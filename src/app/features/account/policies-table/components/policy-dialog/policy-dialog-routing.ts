import { inject, type EnvironmentProviders } from '@angular/core';
import { of } from 'rxjs';

import { PoliciesService, type Policy } from '@api/index';
import { PoliciesTableStore } from '@features/account/policies-table/state/policies-table.store';
import { provideRoutedDialog } from '@shared/components/routed-dialog/routed-dialog.providers';

import type { PolicyDialogData } from './models/policy-dialog.model';
import { PolicyDialog } from './policy-dialog.component';
import { POLICY_DIALOG_DATA_KEY, POLICY_DIALOG_TITLE_ID } from './policy-dialog.constants';

/**
 * Opens the policy form in a routed dialog while the router is at `policies/new` or
 * `policies/:policyId/edit` of `/accounts/:id` (AC-POL-02, DEC-10, AD-15, AD-21), and goes back
 * to `/accounts/:id` on Cancel, Escape and the backdrop. The role guard of the routes has
 * already kept a viewer out (AC-POL-03). Provided by the Account routes, which start it with the
 * first visit to an account.
 */
export function providePolicyDialog(): EnvironmentProviders {
  return provideRoutedDialog<Policy, PolicyDialogData>({
    dataKey: POLICY_DIALOG_DATA_KEY,
    component: PolicyDialog,
    titleId: POLICY_DIALOG_TITLE_ID,
    // A policy that can't be loaded (the error toast has said why) leaves nothing to edit.
    loadRecord: (target) => {
      const policyId = target.params['policyId'];
      return policyId === undefined
        ? of(null)
        : inject(PoliciesService).getPolicy(Number(policyId));
    },
    backUrl: (target) => `/accounts/${target.params['id'] ?? ''}`,
    dialogData: ({ record, cancel, whileSaving }) => {
      // Read when a dialog opens, so that a visit to the page doesn't fetch the policies twice.
      const store = inject(PoliciesTableStore);
      return {
        policy: record,
        cancel,
        save: (value) => whileSaving(() => store.save(value, record)),
      };
    },
  });
}
