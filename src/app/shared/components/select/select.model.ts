/** One choice of an `<app-select>`. `label` is the text shown, already translated by the caller. */
export interface SelectOption<T = unknown> {
  readonly value: T;
  readonly label: string;
  readonly disabled?: boolean;
}
