import type { Appetite } from '@api/index';

import type {
  AccountAddressField,
  AccountFieldMessages,
  AccountNumberField,
  AccountSelectField,
} from './models/account-form.model';

/** The wait after the last keystroke before the account number is checked (AC-MANAGE-07). */
export const ACCOUNT_NUMBER_DEBOUNCE_MS = 300;

/** The statuses an account can be saved with (AC-MANAGE-05, DEC-50). */
export const ACCOUNT_STATUSES = ['Active', 'Under review'] as const;

/** The appetite levels (AC-MANAGE-05, DEC-50). */
export const ACCOUNT_APPETITES: readonly Appetite[] = ['High', 'Medium', 'Cautious'];

/** The winnability levels (AC-MANAGE-05, DEC-50). */
export const ACCOUNT_WINNABILITIES = ['Very Strong', 'Strong', 'Medium', 'Weak'] as const;

/** The stage a new account starts in (AC-MANAGE-06). */
export const DEFAULT_ACCOUNT_STAGE = 'Submitted';

/** The most a premium can be, in dollars (AC-MANAGE-05). */
export const MAX_PREMIUM = 10_000_000_000;

/** The longest an account name or an address line can be (AC-MANAGE-05). */
export const MAX_TEXT_LENGTH = 100;

/** The fewest characters an account name needs (AC-MANAGE-05). */
export const MIN_NAME_LENGTH = 2;

/** The greatest triage score (AC-MANAGE-05). */
export const MAX_TRIAGE = 999;

/** A date as the date input gives it. */
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Five digits (AC-MANAGE-05). */
export const ACCOUNT_NUMBER_PATTERN = /^\d{5}$/;

const KEY = 'dashboard.myAccounts.accountForm';

/** What a field the server refused shows, whatever the server said (AC-MANAGE-09). */
const REFUSED = { refused: `${KEY}.errors.refused` } as const;

export const ACCOUNT_NAME_MESSAGES: AccountFieldMessages = {
  required: `${KEY}.errors.nameRequired`,
  minlength: `${KEY}.errors.nameLength`,
  maxlength: `${KEY}.errors.nameLength`,
  ...REFUSED,
};

export const ACCOUNT_NUMBER_MESSAGES: AccountFieldMessages = {
  required: `${KEY}.errors.accountNumberRequired`,
  pattern: `${KEY}.errors.accountNumberPattern`,
  notUnique: `${KEY}.errors.accountNumberTaken`,
  ...REFUSED,
};

export const RENEWAL_DATE_MESSAGES: AccountFieldMessages = {
  required: `${KEY}.errors.renewalDateRequired`,
  invalidDate: `${KEY}.errors.renewalDateInvalid`,
  pastDate: `${KEY}.errors.renewalDatePast`,
  ...REFUSED,
};

/** The selects, in the order the form shows them. */
export const ACCOUNT_SELECT_FIELDS: readonly AccountSelectField[] = [
  {
    id: 'segment',
    labelKey: `${KEY}.segment`,
    placeholderKey: `${KEY}.placeholders.segment`,
    messages: required('segmentRequired'),
    optionsKey: 'segments',
  },
  {
    id: 'line',
    labelKey: `${KEY}.line`,
    placeholderKey: `${KEY}.placeholders.line`,
    messages: required('lineRequired'),
    optionsKey: 'lines',
  },
  {
    id: 'broker',
    labelKey: `${KEY}.broker`,
    placeholderKey: `${KEY}.placeholders.broker`,
    messages: required('brokerRequired'),
    optionsKey: 'brokers',
  },
  {
    id: 'underwriter',
    labelKey: `${KEY}.underwriter`,
    placeholderKey: `${KEY}.placeholders.underwriter`,
    messages: required('underwriterRequired'),
    optionsKey: 'underwriters',
  },
  {
    id: 'status',
    labelKey: `${KEY}.status`,
    placeholderKey: `${KEY}.placeholders.status`,
    messages: required('statusRequired'),
    fixedOptions: ACCOUNT_STATUSES,
  },
  {
    id: 'appetite',
    labelKey: `${KEY}.appetite`,
    placeholderKey: `${KEY}.placeholders.appetite`,
    messages: required('appetiteRequired'),
    fixedOptions: ACCOUNT_APPETITES,
  },
  {
    id: 'winnability',
    labelKey: `${KEY}.winnability`,
    placeholderKey: `${KEY}.placeholders.winnability`,
    messages: required('winnabilityRequired'),
    fixedOptions: ACCOUNT_WINNABILITIES,
  },
  {
    id: 'stage',
    labelKey: `${KEY}.stage`,
    placeholderKey: `${KEY}.placeholders.stage`,
    messages: required('stageRequired'),
    optionsKey: 'stages',
  },
];

/** The number inputs, in the order the form shows them. */
export const ACCOUNT_NUMBER_FIELDS: readonly AccountNumberField[] = [
  {
    id: 'premium',
    labelKey: `${KEY}.premium`,
    required: true,
    messages: {
      required: `${KEY}.errors.premiumRequired`,
      wholeNumber: `${KEY}.errors.wholeDollars`,
      min: `${KEY}.errors.min`,
      max: `${KEY}.errors.premiumMax`,
      ...REFUSED,
    },
  },
  {
    id: 'ratedPremium',
    labelKey: `${KEY}.ratedPremium`,
    required: false,
    messages: {
      wholeNumber: `${KEY}.errors.wholeDollars`,
      min: `${KEY}.errors.min`,
      max: `${KEY}.errors.premiumMax`,
      ...REFUSED,
    },
  },
  {
    id: 'lossRatio',
    labelKey: `${KEY}.lossRatio`,
    required: false,
    messages: {
      oneDecimal: `${KEY}.errors.oneDecimal`,
      min: `${KEY}.errors.min`,
      max: `${KEY}.errors.max`,
      ...REFUSED,
    },
  },
  {
    id: 'triage',
    labelKey: `${KEY}.triage`,
    required: true,
    messages: {
      required: `${KEY}.errors.triageRequired`,
      wholeNumber: `${KEY}.errors.wholeNumber`,
      min: `${KEY}.errors.min`,
      max: `${KEY}.errors.max`,
      ...REFUSED,
    },
  },
];

/** The two address lines. */
export const ACCOUNT_ADDRESS_FIELDS: readonly AccountAddressField[] = [
  {
    id: 'addressLine1',
    labelKey: `${KEY}.addressLine1`,
    messages: {
      required: `${KEY}.errors.addressRequired`,
      maxlength: `${KEY}.errors.addressLength`,
      ...REFUSED,
    },
  },
  {
    id: 'addressLine2',
    labelKey: `${KEY}.addressLine2`,
    messages: {
      required: `${KEY}.errors.addressRequired`,
      maxlength: `${KEY}.errors.addressLength`,
      ...REFUSED,
    },
  },
];

/** The form's control that holds each field the server can refuse, by the field's name in the request. */
export const REFUSED_FIELD_CONTROLS: Readonly<Record<string, string>> = {
  'address.line1': 'addressLine1',
  'address.line2': 'addressLine2',
};

/** The messages of a field that is only required, or refused by the server. */
function required(key: string): AccountFieldMessages {
  return { required: `${KEY}.errors.${key}`, ...REFUSED };
}
