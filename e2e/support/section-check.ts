// The section-overlap check behind `checkSections` (AC-TEST-07, DEC-63, AD-36, AD-39).

import { type Page } from '@playwright/test';

/**
 * Fails when the boxes of two sections (elements marked `data-check="section"`, AD-36) intersect
 * by more than 1 px both ways, at each viewport size of AC-TEST-07, once every deferred section
 * has rendered. Also fails when the page has fewer than two marked sections.
 */
export function checkSections(_page: Page, _path: string): Promise<void> {
  throw new Error('not implemented');
}
