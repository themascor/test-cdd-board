import type { ToolbarSortOrder } from './models/list-toolbar.model';

/** The menu item id of a sort option in one direction. */
export function sortItemId(optionId: string, order: ToolbarSortOrder): string {
  return `${optionId}:${order}`;
}
