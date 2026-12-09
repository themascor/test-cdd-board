import type { FormControl, FormGroup } from '@angular/forms';
import type { Observable } from 'rxjs';

import type { AccountInput, AccountOptions, Appetite, UniqueCheck } from '@api/index';

/** What the form emits on Save: the fields a client sends for an account. */
export type AccountFormValue = AccountInput;

/** The controls of the account form. The select and number fields hold `null` while empty. */
export interface AccountFormControls {
  readonly name: FormControl<string>;
  readonly accountNumber: FormControl<string>;
  readonly segment: FormControl<string | null>;
  readonly line: FormControl<string | null>;
  readonly broker: FormControl<string | null>;
  readonly underwriter: FormControl<string | null>;
  readonly status: FormControl<string | null>;
  readonly appetite: FormControl<Appetite | null>;
  readonly winnability: FormControl<string | null>;
  readonly stage: FormControl<string | null>;
  readonly renewalDate: FormControl<string>;
  readonly premium: FormControl<number | null>;
  readonly ratedPremium: FormControl<number | null>;
  readonly lossRatio: FormControl<number | null>;
  readonly triage: FormControl<number | null>;
  readonly addressLine1: FormControl<string>;
  readonly addressLine2: FormControl<string>;
}

export type AccountFormGroup = FormGroup<AccountFormControls>;

/** What the form's controls hold, as `getRawValue()` reads them. */
export type AccountFormRawValue = ReturnType<AccountFormGroup['getRawValue']>;

/** Asks the Mock API whether an account number is free; `excludeId` is the account being edited. */
export type AccountNumberCheck = (
  accountNumber: string,
  excludeId?: number,
) => Observable<UniqueCheck>;

/** The translation keys of the messages a field can show, by validator error (AC-MANAGE-08). */
export type AccountFieldMessages = Readonly<Record<string, string>>;

/** A select of the form: its options are a list of `GET /accountOptions` or a fixed list. */
export interface AccountSelectField {
  readonly id:
    'segment' | 'line' | 'broker' | 'underwriter' | 'status' | 'appetite' | 'winnability' | 'stage';
  readonly labelKey: string;
  readonly placeholderKey: string;
  readonly messages: AccountFieldMessages;
  /** The list of `GET /accountOptions` that holds the options. */
  readonly optionsKey?: keyof AccountOptions;
  /** The options that come from the form's configuration (DEC-50). */
  readonly fixedOptions?: readonly string[];
}

/** A numeric input of the form. */
export interface AccountNumberField {
  readonly id: 'premium' | 'ratedPremium' | 'lossRatio' | 'triage';
  readonly labelKey: string;
  readonly required: boolean;
  readonly messages: AccountFieldMessages;
}

/** An address line input of the form. */
export interface AccountAddressField {
  readonly id: 'addressLine1' | 'addressLine2';
  readonly labelKey: string;
  readonly messages: AccountFieldMessages;
}
