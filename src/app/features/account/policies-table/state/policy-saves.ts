import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import { inject, type WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { PoliciesService, type Policy } from '@api/index';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from '@core/http/if-match/if-match.tokens';
import { ToastService } from '@shared/components/toast/toast.service';

import { AccountStore } from '../../state/account.store';
import type { PolicyFormValue } from '../components/policy-form/models/policy-form.model';
import type { PolicySaveOutcome } from '../models/policy-save.model';
import {
  HTTP_CONFLICT,
  HTTP_NO_ANSWER,
  HTTP_PRECONDITION_FAILED,
} from '../policies-table.constants';
import { toastKeyOf } from '../policies-table.utils';

/**
 * Saving a policy from the policy dialog: the rows show the change at once, so the totals follow,
 * and the server's answer replaces it, or, when the request fails, the rows go back.
 *
 * Built by its store in a field initialiser: it calls `inject()`, so it needs that injection context.
 */
export class PolicySaves {
  private readonly api = inject(PoliciesService);
  private readonly toasts = inject(ToastService);
  private readonly account = inject(AccountStore).account;

  /** Ids of policies that are shown before the server has answered; they count down from -1. */
  private nextPendingId = -1;

  constructor(private readonly current: WritableSignal<readonly Policy[]>) {}

  /**
   * Saves a policy: a new one when `editing` is `null`, else the changes to
   * `editing`.
   */
  async save(value: PolicyFormValue, editing: Policy | null): Promise<PolicySaveOutcome> {
    const fields = { ...value, accountId: this.account().id };
    const shownId = editing?.id ?? this.nextPendingId--;
    const shown: Policy = { ...fields, id: shownId, version: editing?.version ?? 0 };
    this.current.update((policies) =>
      editing
        ? policies.map((policy) => (policy.id === shownId ? shown : policy))
        : [...policies, shown],
    );
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    const request = editing
      ? this.api.updatePolicy(editing.id, fields, 'body', {
          context: context.set(RESOURCE_VERSION, editing.version),
        })
      : this.api.createPolicy(fields, 'body', { context });
    try {
      const saved = await firstValueFrom(request);
      this.current.update((policies) =>
        policies.map((policy) => (policy.id === shownId ? saved : policy)),
      );
      return 'saved';
    } catch (error) {
      // Back to what the table showed: the new policy goes, an edited one is as it was.
      this.current.update((policies) =>
        editing
          ? policies.map((policy) => (policy.id === shownId ? editing : policy))
          : policies.filter((policy) => policy.id !== shownId),
      );
      return this.outcomeOf(error);
    }
  }

  /** What a failed save was, and the toast that says so (a taken number is shown on the form). */
  private outcomeOf(error: unknown): PolicySaveOutcome {
    const status = error instanceof HttpErrorResponse ? error.status : HTTP_NO_ANSWER;
    if (status === HTTP_CONFLICT) return 'numberTaken';
    this.toasts.show(toastKeyOf(status), 'error');
    return status === HTTP_PRECONDITION_FAILED ? 'changedElsewhere' : 'failed';
  }
}
