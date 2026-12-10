import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { hasModifierKey } from '@angular/cdk/keycodes';
import { ChangeDetectionStrategy, Component, ViewEncapsulation, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { filter } from 'rxjs';

import { OfflineDisabledDirective } from '@shared/directives/offline-disabled/offline-disabled.directive';

import {
  DELETE_ACCOUNT_DESCRIPTION_ID,
  DELETE_ACCOUNT_TITLE_ID,
} from './delete-account-dialog.constants';
import type {
  DeleteAccountDialogData,
  DeleteAccountDialogResult,
} from './models/delete-account-dialog.model';

/**
 * The content of the delete dialog: "Delete <account name>?", what else goes with
 * the account, and Cancel and Delete. The dialog closes with `true` for Delete and `false` for
 * Cancel and Escape, and stays open when the backdrop is clicked (DEC-49). It has no route.
 */
@Component({
  selector: 'app-delete-account-dialog',
  imports: [OfflineDisabledDirective, TranslatePipe],
  templateUrl: './delete-account-dialog.component.html',
  styleUrl: './delete-account-dialog.component.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteAccountDialog {
  protected readonly data = inject<DeleteAccountDialogData>(DIALOG_DATA);
  protected readonly dialogRef = inject<DialogRef<DeleteAccountDialogResult>>(DialogRef);

  protected readonly titleId = DELETE_ACCOUNT_TITLE_ID;
  protected readonly descriptionId = DELETE_ACCOUNT_DESCRIPTION_ID;

  constructor() {
    this.dialogRef.keydownEvents
      .pipe(
        filter((event) => event.key === 'Escape' && !hasModifierKey(event)),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        event.preventDefault();
        this.dialogRef.close(false);
      });
  }
}
