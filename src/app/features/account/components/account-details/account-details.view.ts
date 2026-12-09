import type { DetailsNavConfig, DetailsSection, DetailsTab } from './models/details-nav.model';

function tab(id: string, labelKey: string): DetailsTab {
  return { id, labelKey, disabled: false };
}

/**
 * The navigation as the sections it draws, and every tab in the order the keys move through: each
 * section's heading, then its items when it is expanded.
 */
export function buildDetailsNav(config: readonly DetailsNavConfig[]): {
  sections: readonly DetailsSection[];
  tabs: readonly DetailsTab[];
} {
  const sections = config.map((section) => ({
    id: section.id,
    tab: tab(section.id, section.labelKey),
    count: section.count,
    expanded: section.expanded,
    items: section.expanded ? section.items.map((item) => tab(item.id, item.labelKey)) : [],
  }));
  return { sections, tabs: sections.flatMap((section) => [section.tab, ...section.items]) };
}
