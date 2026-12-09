import type { FormControl, FormGroup } from '@angular/forms';
import type { Observable } from 'rxjs';

import type { PolicyFields, UniqueCheck } from '../../../api/generated';

/** The lines of business, as the Mock API spells `lob` (the Spec's Domain terms). */
export const POLICY_LINES = [
  'Marine Cargo',
  'General Liability',
  'Workers Comp',
  'Property',
  'Umbrella',
  'D&O Liability',
  'Cyber Liability',
  'Medical Malpractice',
  'Environmental Liability',
  'Product Liability',
] as const;

/** The statuses a policy can be saved with (AC-POL-04). */
export const POLICY_STATUSES = ['Active', 'Pending'] as const;

/** What the form emits on Save: a policy's fields, whose account the dialog adds (T-30, T-31). */
export type PolicyFormValue = Omit<PolicyFields, 'accountId'>;

/** The controls of the policy form. The number fields hold `null` while they are empty. */
export interface PolicyFormControls {
  readonly policyNo: FormControl<string>;
  readonly lob: FormControl<string | null>;
  readonly status: FormControl<string | null>;
  readonly effective: FormControl<string>;
  readonly expiration: FormControl<string>;
  readonly premium: FormControl<number | null>;
  readonly expiringPremium: FormControl<number | null>;
  readonly expiringTech: FormControl<number | null>;
  readonly renewalToTech: FormControl<number | null>;
  readonly renewalTech: FormControl<number | null>;
  readonly lossRatio: FormControl<number | null>;
}

export type PolicyFormGroup = FormGroup<PolicyFormControls>;

/** What the form's controls hold, as `getRawValue()` reads them. */
export type PolicyFormRawValue = ReturnType<PolicyFormGroup['getRawValue']>;

/** Asks the Mock API whether a policy number is free; `excludeId` is the policy being edited. */
export type PolicyNumberCheck = (policyNo: string, excludeId?: number) => Observable<UniqueCheck>;
