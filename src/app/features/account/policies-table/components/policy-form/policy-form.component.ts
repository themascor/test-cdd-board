import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  FormResetEvent,
  FormSubmittedEvent,
  ReactiveFormsModule,
} from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

import { PoliciesService, type Policy } from '@api/index';
import { NetworkStatus } from '@core/network/network-status';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { OfflineDisabledDirective } from '@shared/directives/offline-disabled/offline-disabled.directive';
import { SelectComponent } from '@shared/components/select/select.component';

import {
  POLICY_FIELD_MESSAGES,
  POLICY_LINES,
  POLICY_NUMBER_FIELDS,
  POLICY_STATUSES,
  type PolicyFormValue,
} from './models/policy-form.model';
import {
  createPolicyFormGroup,
  formValueToPolicy,
  policyToFormValue,
  toOption,
} from './policy-form.utils';
import { policyNumberUniqueValidator } from './policy-number.validator';

/**
 * The policy form: a Reactive Form for an optional `policy` to edit.
 * `saved` carries the form's value when Save is pressed on a valid form, `cancelled` fires on
 * Cancel. The dialog around it saves the value (T-31): `saving` shows Save's loading state, and
 * `markPolicyNumberTaken` shows the server's refusal of a number.
 */
@Component({
  selector: 'app-policy-form',
  imports: [
    FieldErrorComponent,
    OfflineDisabledDirective,
    ReactiveFormsModule,
    SelectComponent,
    TranslatePipe,
  ],
  templateUrl: './policy-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PolicyFormComponent {
  private static nextId = 0;

  private readonly policies = inject(PoliciesService);
  private readonly online = inject(NetworkStatus).online;
  private readonly saveButton = viewChild.required<ElementRef<HTMLButtonElement>>('saveButton');

  /** The policy to edit; `null` for a new one. */
  readonly policy = input<Policy | null>(null);
  /** Emits the form's value when Save is pressed on a valid form. */
  readonly saved = output<PolicyFormValue>();
  /** The policy is being saved: Save shows its loading state and can't be pressed again. */
  readonly saving = input(false);
  /** Emits when Cancel is pressed. */
  readonly cancelled = output();

  protected readonly form = createPolicyFormGroup(
    policyNumberUniqueValidator(
      (policyNo, excludeId) => this.policies.checkPolicyNumberUnique(policyNo, excludeId),
      () => this.policy()?.id,
      () => this.policy()?.policyNo,
    ),
  );

  protected readonly messages = POLICY_FIELD_MESSAGES;
  protected readonly numberFields = POLICY_NUMBER_FIELDS;
  protected readonly lineOptions = POLICY_LINES.map(toOption);
  protected readonly statusOptions = POLICY_STATUSES.map(toOption);

  /** Prefix of the DOM ids of this form's labels and messages. */
  protected readonly idPrefix = `app-policy-form-${String(PolicyFormComponent.nextId++)}`;

  private readonly submitted = signal(false);
  /** Changes with every event of the form, so the template re-reads the controls' state. */
  private readonly revision = signal(0);

  /** Whether the policy number's uniqueness is being checked. */
  protected readonly checking = computed(() => {
    this.revision();
    return this.form.controls.policyNo.pending;
  });

  /** Save works on a valid form that has no save in flight. */
  protected readonly canSave = computed(() => {
    this.revision();
    return this.form.valid && !this.saving();
  });

  /**
   * Save can't be pressed while the policy number's check is pending or a save is in flight. While
   * the form is invalid it only looks disabled (`aria-disabled`), so that pressing it is the submit
   * attempt that shows every message: a natively disabled button takes no press and
   * stops Enter from submitting.
   */
  protected readonly blocked = computed(() => {
    this.revision();
    return this.form.pending || this.saving();
  });

  constructor() {
    // Save is `aria-disabled` while the form is invalid and while offline. The offline directive
    // owns that attribute on the button and clears it when the connection returns, so a template
    // binding would be overwritten: the attribute is set here, after every render.
    afterRenderEffect(() => {
      const button = this.saveButton().nativeElement;
      const valid = this.canSave();
      const online = this.online();
      if (valid && online) {
        button.removeAttribute('aria-disabled');
      } else {
        button.setAttribute('aria-disabled', 'true');
      }
    });
    this.form.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof FormSubmittedEvent) this.submitted.set(true);
      if (event instanceof FormResetEvent) this.submitted.set(false);
      this.revision.update((count) => count + 1);
    });
    // Shows the policy being edited, and an empty form for a new one.
    effect(() => {
      const policy = this.policy();
      untracked(() => {
        this.form.reset(policyToFormValue(policy));
      });
    });
  }

  /** Whether a control shows its error: invalid, and touched or the form was submitted. */
  protected invalid(control: AbstractControl): boolean {
    this.revision();
    return control.invalid && (control.touched || this.submitted());
  }

  /** Whether the expiration date shows the date range error of the whole form. */
  protected expirationInvalid(): boolean {
    this.revision();
    const shown = this.form.touched || this.submitted();
    return (
      this.invalid(this.form.controls.expiration) || (shown && this.form.hasError('dateRange'))
    );
  }

  /** Marks the policy number as one another policy has, after the server refused it. */
  markPolicyNumberTaken(): void {
    const control = this.form.controls.policyNo;
    control.setErrors({ notUnique: true });
    control.markAsTouched();
  }

  protected save(): void {
    // An invalid form shows its messages through the submit event; a pending one waits for its check.
    if (this.form.invalid || this.form.pending) return;
    this.saved.emit(formValueToPolicy(this.form.getRawValue()));
  }
}
