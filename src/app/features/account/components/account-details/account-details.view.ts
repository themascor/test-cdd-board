import type { DetailsNavConfig, DetailsSection, DetailsTab } from './models/details-nav.model';

/** The navigation as the sections it draws, and every tab in the order the keys move through. */
export function buildDetailsNav(_config: readonly DetailsNavConfig[]): {
  sections: readonly DetailsSection[];
  tabs: readonly DetailsTab[];
} {
  throw new Error('not implemented');
}
