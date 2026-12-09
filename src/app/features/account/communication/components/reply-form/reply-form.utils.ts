import type { ValidatorFn } from '@angular/forms';

/** A text of spaces only is no message: it fails as `required` does. */
export const notBlank: ValidatorFn = (control) =>
  typeof control.value === 'string' && control.value.trim() === '' ? { required: true } : null;
