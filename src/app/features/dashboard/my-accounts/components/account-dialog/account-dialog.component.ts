import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';

import { DialogPanel } from '@shared/components/routed-dialog/components/dialog-panel/dialog-panel.component';

import { AccountFormComponent } from '../account-form/account-form.component';
import type { AccountFormValue } from '../account-form/models/account-form.model';
import type { AccountDialogData } from './models/account-dialog.model';
import {
  ACCOUNT_DIALOG_TITLE_ID,
  ACCOUNT_DIALOG_TITLE_KEYS,
  SAVE_ERROR_KEYS,
} from './account-dialog.constants';

/**
 * The content of the account dialog (AC-MANAGE-02): its title and the account form, for the
 * account in its data or a new one. Cancel hands over to the dialog data's `cancel`, which closes
 * the dialog. Save hands the form's value to its `save`, which goes through the My accounts store
 * (AD-24); the dialog closes once the account is saved, and after a failure it stays open for
 * another try, with the form marking or announcing what was refused (AC-MANAGE-09).
 */
@Component({
  selector: 'app-account-dialog',
  imports: [AccountFormComponent, DialogPanel],
  templateUrl: './account-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDialog {
  protected readonly data = inject<AccountDialogData>(DIALOG_DATA);

  protected readonly titleId = ACCOUNT_DIALOG_TITLE_ID;
  protected readonly titleKey =
    this.data.account === null ? ACCOUNT_DIALOG_TITLE_KEYS.new : ACCOUNT_DIALOG_TITLE_KEYS.edit;

  /** The form has been saved, and the answer hasn't come yet (AC-MANAGE-09). */
  protected readonly saving = signal(false);
  /** The translation key of the message the last save left in the dialog, if it left one. */
  protected readonly saveError = signal<string | null>(null);

  private readonly form = viewChild.required(AccountFormComponent);

  protected async onSaved(value: AccountFormValue): Promise<void> {
    this.saving.set(true);
    this.saveError.set(null);
    const outcome = await this.data.save(value);
    this.saving.set(false);
    switch (outcome.kind) {
      case 'saved':
        this.data.cancel();
        break;
      case 'numberTaken':
        this.form().markAccountNumberTaken();
        break;
      case 'invalid':
        this.form().markRefusedFields(outcome.fields);
        this.saveError.set(SAVE_ERROR_KEYS.invalid);
        break;
      case 'changedElsewhere':
        this.saveError.set(SAVE_ERROR_KEYS.changedElsewhere);
        break;
      case 'failed':
        this.saveError.set(SAVE_ERROR_KEYS.failed);
        break;
    }
  }
}
