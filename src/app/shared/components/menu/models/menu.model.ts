/** One choice in a menu. `labelKey` is a translation key, never display text. */
export interface MenuItem {
  readonly id: string;
  readonly labelKey: string;
  /** Translation key of a muted qualifier after the label, such as a sort direction. */
  readonly suffixKey?: string;
  readonly disabled?: boolean;
}
