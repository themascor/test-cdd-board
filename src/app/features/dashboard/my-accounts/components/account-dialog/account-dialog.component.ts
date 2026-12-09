import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { DialogPanel } from '@shared/components/routed-dialog/components/dialog-panel/dialog-panel.component';

import { AccountFormComponent } from '../account-form/account-form.component';
import type { AccountDialogData } from './models/account-dialog.model';
import { ACCOUNT_DIALOG_TITLE_ID, ACCOUNT_DIALOG_TITLE_KEYS } from './account-dialog.constants';

/**
 * The content of the account dialog (AC-MANAGE-02): its title and the account form, for the
 * account in its data or a new one. Cancel and Save hand over to the dialog data's `cancel` and
 * `save`; the dialog doesn't save itself (AD-24).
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
}
