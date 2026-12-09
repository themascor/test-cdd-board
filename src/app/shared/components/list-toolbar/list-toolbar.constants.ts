import type { ToolbarSortOrder } from './models/list-toolbar.model';

/** How long the search field waits after the last keystroke before it emits (AC-DASH-12). */
export const SEARCH_DEBOUNCE_MS = 300;

/** The search field's look: the design's 250 x 28 px field on the row-active surface. */
export const SEARCH_FIELD_CLASS =
  'mr-1.5 h-7 w-[250px] min-w-0 rounded-toolbar border-0 bg-row-active px-4 text-base text-text placeholder:text-placeholder';

/** The look of the Filter, Sort and Group buttons: the design's 100 x 28 px outlined pill. */
export const BUTTON_CLASS =
  'inline-flex h-7 w-[100px] cursor-pointer items-center justify-center rounded-toolbar border border-primary text-base font-medium text-primary transition-opacity hover:opacity-80';

/** The directions of the Sort menu, with the translation key of each one's qualifier. */
export const SORT_ORDERS: readonly {
  readonly order: ToolbarSortOrder;
  readonly suffixKey: string;
}[] = [
  { order: 'asc', suffixKey: 'common.listToolbar.ascending' },
  { order: 'desc', suffixKey: 'common.listToolbar.descending' },
];

/** The menu item id of a sort option in one direction. */
export function sortItemId(optionId: string, order: ToolbarSortOrder): string {
  return `${optionId}:${order}`;
}
