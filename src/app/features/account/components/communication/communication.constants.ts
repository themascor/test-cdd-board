import type { TranslateService } from '@ngx-translate/core';
import type { Observable } from 'rxjs';

import type { ToolbarOption } from '../../../../shared/components/list-toolbar/list-toolbar.model';
import type { LabelsByKey, StatusChoice } from './models/messages.model';

/** The height of the cards' area in the section, in px: the loading skeleton's height. */
export const CARDS_AREA_HEIGHT_PX = 575;

/** The Group menu's options (AC-ACCT-16). Each id is a `MessageGrouping`. */
export const GROUP_OPTIONS: readonly ToolbarOption[] = [
  { id: 'none', labelKey: 'account.communication.groupOptions.none' },
  { id: 'status', labelKey: 'account.communication.groupOptions.status' },
];

/** The Status select's choices (AC-ACCT-16). */
export const STATUS_CHOICES: readonly StatusChoice[] = [
  { value: null, labelKey: 'account.communication.filters.all' },
  { value: 'new', labelKey: 'account.communication.filters.new' },
  { value: 'responded', labelKey: 'account.communication.filters.responded' },
];

/** The translation key of the heading of the group of messages with a status. */
export function groupHeadingKey(status: string): string {
  return `account.communication.groups.${status}`;
}

/** The labels before the translations have arrived. */
export const NO_LABELS: LabelsByKey = {};

/** The Status select's labels by translation key, which follow the active language. */
export function labelsOf(translate: TranslateService): Observable<LabelsByKey> {
  // `stream` is typed loosely: given several keys it emits an object of translations by key.
  return translate.stream(
    STATUS_CHOICES.map((choice) => choice.labelKey),
  ) as Observable<LabelsByKey>;
}
