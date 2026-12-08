import { ISO_DATE_PATTERN } from './iso-date.constants';

/**
 * The year, month and day of an ISO date or timestamp, as text without leading zeros on the month
 * and day. They are read from the text, so no time zone shifts them.
 */
export function isoDateParts(
  value: string | null | undefined,
): { year: string; month: string; day: string } | null {
  const match = ISO_DATE_PATTERN.exec(value ?? '');
  if (!match) {
    return null;
  }
  const [, year = '', month = '', day = ''] = match;
  return { year, month: String(Number(month)), day: String(Number(day)) };
}
