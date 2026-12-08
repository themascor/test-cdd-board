import { ChangeDetectionStrategy, Component, forwardRef, input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { SelectOption } from './select.model';

/**
 * A custom select (AC-UI-04): a combobox button that opens a listbox in a CDK overlay. It is a
 * `ControlValueAccessor`, so it works in Reactive and template-driven forms (AC-POL-09).
 */
@Component({
  selector: 'app-select',
  templateUrl: './select.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectComponent),
      multi: true,
    },
  ],
})
export class SelectComponent<T = unknown> implements ControlValueAccessor {
  /** The choices, in the order shown. */
  readonly options = input.required<readonly SelectOption<T>[]>();
  /** The text shown while nothing is selected, already translated. */
  readonly placeholder = input('');
  /** The accessible name, already translated (AC-A11Y-04). Use `labelledBy` for a visible label. */
  readonly label = input<string>();
  /** The id of the element that labels the select (AC-A11Y-04). */
  readonly labelledBy = input<string>();

  writeValue(_value: T | null): void {
    throw new Error('not implemented');
  }

  registerOnChange(_fn: (value: T | null) => void): void {
    throw new Error('not implemented');
  }

  registerOnTouched(_fn: () => void): void {
    throw new Error('not implemented');
  }

  setDisabledState(_isDisabled: boolean): void {
    throw new Error('not implemented');
  }
}
