/** One tab of the navigation bar. `labelKey` is a translation key, never display text (AC-I18N-01). */
export interface NavTab {
  readonly id: string;
  readonly labelKey: string;
  /** The icon file's name in `/assets/icons/`. */
  readonly icon: string;
  /** Where the tab's link goes. */
  readonly link: string;
  /** A fragment of the linked page to scroll into view. */
  readonly fragment?: string;
  /** The tab is active on this path and on every path under it. It can differ from `link` (DEC-06). */
  readonly activePath: string;
}
