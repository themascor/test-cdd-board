import { DIALOG_DATA } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { PolicyFormComponent } from '../policy-form/policy-form.component';
import type { PolicyFormValue } from '../policy-form/models/policy-form.model';
import type { PolicyDialogData } from './models/policy-dialog.model';
import { POLICY_DIALOG_TITLE_ID, POLICY_DIALOG_TITLE_KEYS } from './policy-dialog.constants';

/**
 * The content of the policy dialog (AC-POL-02): its title and the policy form, for the policy in
 * its data or a new one. Cancel goes back to the Account page, which closes the dialog. Save
 * hands the form's value to the dialog data's `save`; the dialog goes back to the Account page
 * once the policy is saved (AC-POL-07).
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

  /** The form has been saved, and the answer hasn't come yet (AC-POL-07). */
  protected readonly saving = signal(false);

  private readonly form = viewChild.required(PolicyFormComponent);

  /**
   * Saves the form's value. The dialog closes once the policy is saved; after a failure it stays
   * open for another try, and a number another policy has is marked on the form (AC-POL-07, AC-POL-08).
   */
  protected async onSaved(value: PolicyFormValue): Promise<void> {
    this.saving.set(true);
    const outcome = await this.data.save(value);
    this.saving.set(false);
    if (outcome === 'saved') this.data.cancel();
    else if (outcome === 'numberTaken') this.form().markPolicyNumberTaken();
  }

  protected readonly titleId = POLICY_DIALOG_TITLE_ID;
  protected readonly titleKey =
    this.data.policy === null ? POLICY_DIALOG_TITLE_KEYS.new : POLICY_DIALOG_TITLE_KEYS.edit;
}
