import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, ViewEncapsulation, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { PolicyFormComponent } from '../policy-form/policy-form.component';
import type { PolicyDialogData } from './models/policy-dialog.model';
import { POLICY_DIALOG_TITLE_ID, POLICY_DIALOG_TITLE_KEYS } from './policy-dialog.constants';

/**
 * The content of the policy dialog (AC-POL-02): its title and the policy form, for the policy in
 * its data or a new one. Cancel closes the dialog. Saving comes in T-31.
 */
@Component({
  selector: 'app-policy-dialog',
  imports: [PolicyFormComponent, TranslatePipe],
  templateUrl: './policy-dialog.component.html',
  styleUrl: './policy-dialog.component.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PolicyDialog {
  protected readonly data = inject<PolicyDialogData>(DIALOG_DATA);
  protected readonly ref = inject(DialogRef);

  protected readonly titleId = POLICY_DIALOG_TITLE_ID;
  protected readonly titleKey =
    this.data.policy === null ? POLICY_DIALOG_TITLE_KEYS.new : POLICY_DIALOG_TITLE_KEYS.edit;
}
