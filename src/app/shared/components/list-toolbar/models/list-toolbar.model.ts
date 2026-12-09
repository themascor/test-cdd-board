import type { MenuItem } from '../../menu/models/menu.model';

/** One choice of the Sort or Group menu. `labelKey` is a translation key (AC-I18N-01). */
export type ToolbarOption = Pick<MenuItem, 'id' | 'labelKey'>;

/** The direction of a sort. */
export type ToolbarSortOrder = 'asc' | 'desc';

/** What the Sort menu emits: the option's `id` and a direction. */
export interface ToolbarSortChoice {
  readonly field: string;
  readonly order: ToolbarSortOrder;
}
