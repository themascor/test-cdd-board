import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import {
  AbstractControl,
  FormResetEvent,
  FormSubmittedEvent,
  ValidationErrors,
} from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { merge } from 'rxjs';

import { FieldErrorMessage } from './models/field-error.model';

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
  styleUrl: './field-error.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[id]': 'id',
    // The element stays in the page, so a message that appears in it is read out.
    'aria-live': 'polite',
  },
})
export class FieldErrorComponent {
  private static nextId = 0;

  /**
   * The control whose errors are shown. It must already belong to its form when it is bound: the
   * form's submit and reset are read from the control's root at that moment.
   */
  readonly control = input.required<AbstractControl | null>();
  /** Maps an error key (`required`, `minlength`, …) to the translation key of its message. */
  readonly messages = input.required<Readonly<Record<string, string>>>();

  /** The DOM id of this element, which the control's `aria-describedby` points at. */
  readonly id = `app-field-error-${String(FieldErrorComponent.nextId++)}`;

  private readonly touched = signal(false);
  private readonly errors = signal<ValidationErrors | null>(null);
  private readonly submitted = signal(false);

  protected readonly message = computed<FieldErrorMessage | null>(() => {
    const errors = this.errors();
    if (!errors || !(this.touched() || this.submitted())) return null;
    const messages = this.messages();
    for (const [name, detail] of Object.entries(errors)) {
      const key = messages[name];
      if (key) {
        const params = typeof detail === 'object' ? (detail as Record<string, unknown>) : undefined;
        return { key, params };
      }
    }
    return null;
  });

  constructor() {
    effect((onCleanup) => {
      const control = this.control();
      const read = (): void => {
        this.touched.set(control?.touched ?? false);
        this.errors.set(control?.errors ?? null);
      };
      read();
      this.submitted.set(false);
      if (!control) return;
      // The root control reports its form's submit and reset; the control reports the rest.
      const events = merge(control.events, control.root.events).subscribe((event) => {
        if (event instanceof FormSubmittedEvent) this.submitted.set(true);
        if (event instanceof FormResetEvent) this.submitted.set(false);
        read();
      });
      onCleanup(() => {
        events.unsubscribe();
      });
    });
  }
}
