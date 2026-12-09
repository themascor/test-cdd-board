import type { Observable } from 'rxjs';
import type { TranslateService } from '@ngx-translate/core';

import { lineStyle } from '../data/line-style.utils';
import type { LabelsByKey } from './models/policies-table.model';
import type { PolicyGroupView } from './models/policy-group-view.model';
import type { PolicyGroup } from './models/policy-row.model';
import {
  HTTP_NO_ANSWER,
  HTTP_NOT_FOUND,
  HTTP_PRECONDITION_FAILED,
  RATE_CHANGE_DANGER_FROM,
  SAVE_TOAST_KEYS,
  SERVER_ERROR_FROM,
  STATUS_CHOICES,
  STATUS_COLORS,
} from './policies-table.constants';

/** The groups of rows with how to draw each row's line, status and rate change. */
export function toGroupViews(groups: readonly PolicyGroup[]): readonly PolicyGroupView[] {
  return groups.map((group) => ({
    id: group.id,
    label: group.label,
    count: group.rows.length,
    rows: group.rows.map((row) => ({
      id: row.id,
      row,
      line: lineStyle(row.line),
      statusColor: STATUS_COLORS[row.status] ?? 'primary-strong',
      rateChangeDanger: row.rateChange !== null && row.rateChange >= RATE_CHANGE_DANGER_FROM,
    })),
  }));
}

/**
 * The translation key of the toast for a failed save's HTTP status: the 412 has its own text
 * (AC-POL-08), the others follow the error toast's texts (AC-DATA-05). A 409 has none, because
 * the form marks the policy number.
 */
export function toastKeyOf(status: number): string {
  if (status === HTTP_PRECONDITION_FAILED) return SAVE_TOAST_KEYS.changedElsewhere;
  if (status === HTTP_NO_ANSWER) return SAVE_TOAST_KEYS.network;
  if (status === HTTP_NOT_FOUND) return SAVE_TOAST_KEYS.notFound;
  return status >= SERVER_ERROR_FROM ? SAVE_TOAST_KEYS.server : SAVE_TOAST_KEYS.other;
}

/** The Status select's labels by translation key, which follow the active language. */
export function labelsOf(translate: TranslateService): Observable<LabelsByKey> {
  // `stream` is typed loosely: given several keys it emits an object of translations by key.
  return translate.stream(
    STATUS_CHOICES.map((choice) => choice.labelKey),
  ) as Observable<LabelsByKey>;
}
