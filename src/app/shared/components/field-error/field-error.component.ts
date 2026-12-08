import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

import { FieldErrorMessage } from './field-error.model';

/**
 * The validation message of one form control (AC-UI-07): the first error the control has that
 * `messages` knows, shown once the control is touched or its form is submitted. Point the control's
 * `aria-describedby` at `id` (`<app-field-error #error="appFieldError" …>` then `error.id`).
 */
@Component({
  selector: 'app-field-error',
  exportAs: 'appFieldError',
  imports: [TranslatePipe],
  templateUrl: './field-error.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldErrorComponent {
  /** The control whose errors are shown. */
  readonly control = input.required<AbstractControl | null>();
  /** Maps an error key (`required`, `minlength`, …) to the translation key of its message. */
  readonly messages = input.required<Readonly<Record<string, string>>>();

  /** The DOM id of the element that holds the message. */
  readonly id = 'not-implemented';

  protected readonly message = computed<FieldErrorMessage | null>(() => {
    throw new Error('not implemented');
  });
}
