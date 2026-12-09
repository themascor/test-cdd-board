/** One entry of the Account Details side navigation, as the template and the key manager see it. */
export interface DetailsTab {
  /** Unique among the tabs; the DOM ids derive from it. */
  readonly id: string;
  /** Translation key of the entry's text. */
  readonly labelKey: string;
  /** Read by the CDK key manager, which skips a disabled item: no tab is. */
  readonly disabled: boolean;
}

/** A section of the navigation: a heading tab with a count, and its item tabs when expanded. */
export interface DetailsSection {
  readonly id: string;
  /** The section's heading tab. */
  readonly tab: DetailsTab;
  /** The number the heading shows (DEC-21: fixed, not computed). */
  readonly count: number;
  readonly expanded: boolean;
  readonly items: readonly DetailsTab[];
}

/** The navigation as configuration: the sections of the design (DEC-21). */
export interface DetailsNavConfig {
  readonly id: string;
  readonly labelKey: string;
  readonly count: number;
  readonly expanded: boolean;
  readonly items: readonly { readonly id: string; readonly labelKey: string }[];
}
