/** One choice in a menu. `labelKey` is a translation key, never display text (AC-I18N-01). */
export interface MenuItem {
  readonly id: string;
  readonly labelKey: string;
  readonly disabled?: boolean;
}
