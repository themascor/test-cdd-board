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
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  FormResetEvent,
  FormSubmittedEvent,
  ReactiveFormsModule,
  type ValidationErrors,
} from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

import { type Account, AccountsService } from '@api/index';
import { NetworkStatus } from '@core/network/network-status';
import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { OfflineDisabledDirective } from '@shared/directives/offline-disabled/offline-disabled.directive';
import { SelectComponent } from '@shared/components/select/select.component';

import {
  ACCOUNT_ADDRESS_FIELDS,
  ACCOUNT_NUMBER_FIELDS,
  ACCOUNT_NUMBER_MESSAGES,
  ACCOUNT_NAME_MESSAGES,
  ACCOUNT_SELECT_FIELDS,
  REFUSED_FIELD_CONTROLS,
  RENEWAL_DATE_MESSAGES,
} from './account-form.constants';
import {
  accountToFormValue,
  createAccountFormGroup,
  formValueToAccountInput,
  toOption,
} from './account-form.utils';
import { accountNumberUniqueValidator } from './account-number.validator';
import type { AccountFormControls, AccountFormValue } from './models/account-form.model';

/**
 * The account form: a Reactive Form for an optional `account` to
 * edit. `saved` carries the form's value when Save is pressed on a valid form, `cancelled` fires
 * on Cancel. The dialog around it and the save itself come in T-39 and T-40.
 */
@Component({
  selector: 'app-account-form',
  imports: [
    FieldErrorComponent,
    OfflineDisabledDirective,
    ReactiveFormsModule,
    SelectComponent,
    TranslatePipe,
  ],
  templateUrl: './account-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountFormComponent {
  private static nextId = 0;

  private readonly accounts = inject(AccountsService);
  private readonly online = inject(NetworkStatus).online;

  /** The account to edit; `null` for a new one. */
  readonly account = input<Account | null>(null);
  /** Emits the form's value when Save is pressed on a valid form. */
  readonly saved = output<AccountFormValue>();
  /** The account is being saved: Save shows its loading state and can't be pressed again. */
  readonly saving = input(false);
  /** The translation key of the message the last save left, announced as an alert. */
  readonly saveError = input<string | null>(null);
  /** Emits when Cancel is pressed. */
  readonly cancelled = output();

  private readonly saveButton = viewChild.required<ElementRef<HTMLButtonElement>>('saveButton');
  private readonly accountOptions = rxResource({
    stream: () => this.accounts.getAccountOptions(),
  });

  protected readonly form = createAccountFormGroup(
    accountNumberUniqueValidator(
      (accountNumber, excludeId) =>
        this.accounts.checkAccountNumberUnique(accountNumber, excludeId),
      () => this.account()?.id,
      () => this.account()?.accountNumber,
    ),
    () => this.account() === null,
  );

  protected readonly nameMessages = ACCOUNT_NAME_MESSAGES;
  protected readonly accountNumberMessages = ACCOUNT_NUMBER_MESSAGES;
  protected readonly renewalDateMessages = RENEWAL_DATE_MESSAGES;
  protected readonly numberFields = ACCOUNT_NUMBER_FIELDS;
  protected readonly addressFields = ACCOUNT_ADDRESS_FIELDS;

  /** Prefix of the DOM ids of this form's labels and messages. */
  protected readonly idPrefix = `app-account-form-${String(AccountFormComponent.nextId++)}`;

  private readonly submitted = signal(false);
  /** Changes with every event of the form, so the template re-reads the controls' state. */
  private readonly revision = signal(0);

  /** Each select with its options: from `GET /accountOptions` or from the form's configuration. */
  protected readonly selects = computed(() => {
    const loaded = this.accountOptions.hasValue() ? this.accountOptions.value() : null;
    return ACCOUNT_SELECT_FIELDS.map((field) => {
      const values = field.fixedOptions ?? (field.optionsKey && loaded?.[field.optionsKey]) ?? [];
      return { id: field.id, field, options: values.map(toOption) };
    });
  });

  /** Whether the account number's uniqueness is being checked. */
  protected readonly checking = computed(() => {
    this.revision();
    return this.form.controls.accountNumber.pending;
  });

  /** Whether each control shows its error: invalid, and touched or the form was submitted. */
  protected readonly showError = computed(() => {
    this.revision();
    const submitted = this.submitted();
    const controls = this.form.controls;
    return Object.fromEntries(
      (Object.keys(controls) as (keyof AccountFormControls)[]).map((id) => [
        id,
        controls[id].invalid && (controls[id].touched || submitted),
      ]),
    ) as Record<keyof AccountFormControls, boolean>;
  });

  /** Save works on a valid form that has no save in flight. */
  protected readonly canSave = computed(() => {
    this.revision();
    return this.form.valid && !this.saving();
  });

  /**
   * Save can't be pressed while the account number's check is pending or a save is in flight.
   * While the form is invalid it only looks disabled (`aria-disabled`), so that pressing it is the
   * submit attempt that shows every message: a natively disabled button takes no
   * press and stops Enter from submitting.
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
    // Shows the account being edited, and an empty form for a new one.
    effect(() => {
      const account = this.account();
      untracked(() => {
        this.form.reset(accountToFormValue(account));
      });
    });
  }

  /** Marks the account number as one another account has, after the server refused it. */
  markAccountNumberTaken(): void {
    this.markRefused(this.form.controls.accountNumber, { notUnique: true });
  }

  /** Marks the controls the server refused, by the names of its `fields`. */
  markRefusedFields(fields: Readonly<Record<string, string>>): void {
    const controls = new Map<string, AbstractControl>(Object.entries(this.form.controls));
    for (const name of Object.keys(fields)) {
      const control = controls.get(REFUSED_FIELD_CONTROLS[name] ?? name);
      if (control) this.markRefused(control, { refused: true });
    }
  }

  protected save(): void {
    // An invalid form shows its messages through the submit event; a pending one waits for its check.
    if (this.form.invalid || this.form.pending || this.saving()) return;
    this.saved.emit(formValueToAccountInput(this.form.getRawValue()));
  }

  /** Adds an error to a control and shows it; the control's next change validates it afresh. */
  private markRefused(control: AbstractControl, error: ValidationErrors): void {
    control.setErrors({ ...control.errors, ...error });
    control.markAsTouched();
  }
}
