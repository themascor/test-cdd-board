/** One choice of an `<app-select>`. `label` is the text shown, already translated by the caller. */
export interface SelectOption<T = unknown> {
  readonly value: T;
  readonly label: string;
  readonly disabled?: boolean;
}

/** An option as the listbox shows it: with the DOM id `aria-controls` and the keys point at. */
export interface SelectItem<T = unknown> {
  readonly id: string;
  readonly option: SelectOption<T>;
  readonly selected: boolean;
  /** Read by the CDK key manager, which skips a disabled item. */
  readonly disabled: boolean;
}
