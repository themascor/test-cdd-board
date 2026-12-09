/** The message a `<app-field-error>` shows: its translation key and the error's own values. */
export interface FieldErrorMessage {
  readonly key: string;
  /** What the failed validator reports, such as `{ requiredLength: 3, actualLength: 1 }`. */
  readonly params: Record<string, unknown> | undefined;
}
