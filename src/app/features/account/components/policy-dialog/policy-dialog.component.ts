import { Dialog, type DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  untracked,
  viewChild,
  type TemplateRef,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { PoliciesService } from '../../../../api/generated';
import { accountIdOf } from '../../data/policy-role.guard';
import { PolicyFormComponent } from '../policy-form/policy-form.component';
import {
  POLICY_DIALOG_CONFIG,
  POLICY_DIALOG_TITLE_ID,
  POLICY_DIALOG_TITLE_KEYS,
} from './policy-dialog.constants';

/**
 * The routed component of `policies/new` and `policies/:policyId/edit` (DEC-10): it opens the
 * policy form in a CDK dialog over the Account page (AD-15, AC-POL-02) and shows nothing itself.
 * Cancel, Escape and the backdrop close the dialog and navigate back to `/accounts/:id`; leaving
 * the route by other means closes it too. The role guard has already let an underwriter in
 * (AC-POL-03). Saving comes in T-31.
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
  private readonly dialog = inject(Dialog);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(PoliciesService);

  private readonly template = viewChild<TemplateRef<unknown>>('dialogTemplate');
  private ref: DialogRef | undefined;
  private destroyed = false;

  /** The id of the policy to edit, or `null` for a new one. */
  private readonly policyId = this.route.snapshot.paramMap.get('policyId');

  protected readonly titleId = POLICY_DIALOG_TITLE_ID;
  protected readonly titleKey =
    this.policyId === null ? POLICY_DIALOG_TITLE_KEYS.new : POLICY_DIALOG_TITLE_KEYS.edit;

  /** The policy being edited, loaded from `GET /policies/:id`; idle for a new policy. */
  protected readonly policy = rxResource({
    params: () => (this.policyId === null ? undefined : Number(this.policyId)),
    stream: ({ params: id }) => this.api.getPolicy(id),
  });

  /** A new policy has nothing to wait for; an edited one opens with its values in place. */
  private readonly ready = computed(() => this.policyId === null || this.policy.hasValue());

  constructor() {
    effect(() => {
      const template = this.template();
      if (template && this.ready() && !this.ref) {
        untracked(() => {
          this.open(template);
        });
      }
    });
    // A policy that can't be loaded (the error toast has said why) leaves nothing to edit.
    effect(() => {
      if (this.policy.error()) {
        untracked(() => {
          this.leave();
        });
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.ref?.close();
    });
  }

  protected cancel(): void {
    this.ref?.close();
  }

  private open(template: TemplateRef<unknown>): void {
    this.ref = this.dialog.open(template, POLICY_DIALOG_CONFIG);
    this.ref.closed.subscribe(() => {
      this.leave();
    });
  }

  /** Goes back to the Account page the dialog opened over. */
  private leave(): void {
    if (this.destroyed) return;
    void this.router.navigate(['/accounts', accountIdOf(this.route.snapshot)]);
  }
}
