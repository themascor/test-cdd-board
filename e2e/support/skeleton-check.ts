// The skeleton check (AC-TEST-10, DEC-75, AD-40): every loading section shows a skeleton whose
// blocks differ in colour from their card.

import { type Page } from '@playwright/test';

/** The loading sections of the Dashboard (DEC-75), as their `data-loading-section` markers name them. */
export const DASHBOARD_SECTIONS: readonly string[] = [
  'work-queue',
  'portfolio-goals',
  'market-intelligence',
  'my-accounts',
];

/** The loading sections of the Account page (DEC-75). */
export const ACCOUNT_SECTIONS: readonly string[] = [
  'needs-attention',
  'exposure-distribution',
  'policy-cards',
  'winnability-summary',
  'winnability-factors',
  'recommendations',
  'communication',
  'policies-table',
];

/** How long a section's skeleton has to show up. */
export const SKELETON_TIMEOUT_MS = 10_000;

/**
 * Waits for the skeleton of each named loading section and fails, naming the section, when it
 * never shows or when one of its blocks is coloured like its card.
 */
export function checkSkeletons(
  _page: Page,
  _names: readonly string[],
  _timeoutMs = SKELETON_TIMEOUT_MS,
): Promise<void> {
  return Promise.reject(new Error('not implemented'));
}
