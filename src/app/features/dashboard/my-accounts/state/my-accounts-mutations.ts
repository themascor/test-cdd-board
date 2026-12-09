import { HttpContext } from '@angular/common/http';
import { inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { AccountsService, type Account } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from '@core/http/if-match/if-match.tokens';
import { ToastService } from '@shared/components/toast/toast.service';

import type { AccountFormValue } from '../components/account-form/models/account-form.model';
import { ACCOUNT_DELETED_TOAST_KEY } from '../my-accounts.constants';
import type { AccountSaveOutcome } from './models/account-save.model';
import type { MyAccountsPageLoader } from './my-accounts-page-loader';
import type { MyAccountsQueryState } from './my-accounts-query-state';
import {
  ACCOUNT_ADDED_TOAST_KEY,
  ACCOUNT_UPDATED_TOAST_KEY,
  FIRST_PAGE,
} from './my-accounts.store.constants';
import { saveOutcomeOf } from './my-accounts.store.utils';

/**
 * What changes the accounts of the My accounts list: delete and save. Each shows its change on
 * the loaded page at once and puts it back when the server refuses it.
 *
 * Built by its store in a field initialiser: it calls `inject()`, so it needs that injection context.
 */
export class MyAccountsMutations {
  private readonly api = inject(AccountsService);
  private readonly toasts = inject(ToastService);
  private readonly referenceData = inject(ReferenceDataService);

  constructor(
    private readonly query: MyAccountsQueryState,
    private readonly loader: MyAccountsPageLoader,
  ) {}

  /**
   * Takes the account off the page at once and deletes it with the version it was read at.
   * On success the page is fetched again, the previous page when this one has no
   * rows left, and the shared work queue is too (DEC-46). On failure the row comes
   * back, and the central error toast says why. An account that isn't on the page is left alone.
   */
  deleteAccount(id: number): void {
    const target = this.loader.current().find((account) => account.id === id);
    if (!target) return;
    const source = this.loader.sourceRows();
    this.loader.current.update((rows) => rows.filter((account) => account.id !== id));
    this.api
      .deleteAccount(id, 'body', {
        context: new HttpContext().set(RESOURCE_VERSION, target.version),
      })
      .subscribe({
        next: () => {
          this.afterDelete();
        },
        error: () => {
          this.restore(source, id);
        },
      });
  }

  /**
   * Saves an account: a new one when `editing` is `null`, else the
   * changes to `editing`. The request shows its errors on the form, so the central error toast
   * stays away (AD-24); a refusal ends as an outcome, never as a thrown error, and leaves the
   * page as it was.
   */
  async saveAccount(value: AccountFormValue, editing: Account | null): Promise<AccountSaveOutcome> {
    try {
      if (editing) await this.updateAccount(value, editing);
      else await this.createAccount(value);
      return { kind: 'saved' };
    } catch (error) {
      return saveOutcomeOf(error);
    }
  }

  /** Adds the account, then fetches the current page again so the table shows it. */
  private async createAccount(value: AccountFormValue): Promise<void> {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    await firstValueFrom(this.api.createAccount(value, 'body', { context }));
    this.toasts.show(ACCOUNT_ADDED_TOAST_KEY, 'success');
    this.query.retry();
  }

  /**
   * The row shows the change at once and the answer replaces it; the page isn't fetched again
   * (DEC-45). The version the account was read at goes with the request (AD-12). On a failure the
   * row goes back to what it was, unless the page has been replaced meanwhile.
   */
  private async updateAccount(value: AccountFormValue, editing: Account): Promise<void> {
    const context = new HttpContext()
      .set(SKIP_ERROR_TOAST, true)
      .set(RESOURCE_VERSION, editing.version);
    const { current } = this.loader;
    const before = current().find((row) => row.id === editing.id);
    const shown: Account = { ...editing, ...value };
    current.update((rows) => rows.map((row) => (row.id === editing.id ? shown : row)));
    try {
      const saved = await firstValueFrom(
        this.api.updateAccount(editing.id, value, 'body', { context }),
      );
      current.update((rows) => rows.map((row) => (row === shown ? saved : row)));
    } catch (error) {
      if (before) current.update((rows) => rows.map((row) => (row === shown ? before : row)));
      throw error;
    }
    this.toasts.show(ACCOUNT_UPDATED_TOAST_KEY, 'success');
  }

  private afterDelete(): void {
    this.toasts.show(ACCOUNT_DELETED_TOAST_KEY, 'success');
    this.referenceData.reloadWorkQueue();
    const { page } = this.query.query();
    if (this.loader.current().length === 0 && page > FIRST_PAGE) {
      this.query.setPage(page - 1);
    } else {
      this.query.retry();
    }
  }

  /** Puts a row back in its place, unless the page it was on has been replaced meanwhile. */
  private restore(source: readonly Account[], id: number): void {
    if (this.loader.sourceRows() !== source) return;
    const present = new Set(this.loader.current().map((account) => account.id)).add(id);
    this.loader.current.set(source.filter((account) => present.has(account.id)));
  }
}
