import type { ToolbarSortOrder } from './models/list-toolbar.model';

/** How long the search field waits after the last keystroke before it emits. */
export const SEARCH_DEBOUNCE_MS = 300;

/** The search field's look: the design's 250 x 28 px field on the row-active surface. */
export const SEARCH_FIELD_CLASS =
  'mr-1.5 h-7 w-[250px] min-w-0 rounded-toolbar border-0 bg-row-active px-4 text-base text-text placeholder:text-placeholder';

/** The look of the Filter, Sort and Group buttons: the design's 100 x 28 px outlined pill. */
export const BUTTON_CLASS =
  'inline-flex h-7 w-[100px] cursor-pointer items-center justify-center rounded-toolbar border border-primary text-base font-medium text-primary transition-opacity hover:opacity-80';

/** The look of "+ New": the Filter button's size, filled, and dimmed while it is `aria-disabled`. */
export const NEW_BUTTON_CLASS =
  'inline-flex h-7 w-[100px] cursor-pointer items-center justify-center rounded-toolbar bg-primary text-base font-medium text-text-on-primary transition-opacity hover:opacity-90 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:opacity-60';

/** The directions of the Sort menu, with the translation key of each one's qualifier. */
export const SORT_ORDERS: readonly {
  readonly order: ToolbarSortOrder;
  readonly suffixKey: string;
}[] = [
  { order: 'asc', suffixKey: 'common.listToolbar.ascending' },
  { order: 'desc', suffixKey: 'common.listToolbar.descending' },
];
