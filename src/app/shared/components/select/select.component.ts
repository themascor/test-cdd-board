import { CdkConnectedOverlay, CdkOverlayOrigin } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { IconComponent } from '../icon/icon.component';
import { SelectItem, SelectOption } from './select.model';

let nextId = 0;

/**
 * A custom select (AC-UI-04): a combobox button that opens a listbox in a CDK overlay. It is a
 * `ControlValueAccessor`, so it works in Reactive and template-driven forms (AC-POL-09).
 */
@Component({
  selector: 'app-select',
  imports: [CdkConnectedOverlay, CdkOverlayOrigin, IconComponent],
  templateUrl: './select.component.html',
  styleUrl: './select.component.css',
  encapsulation: ViewEncapsulation.None,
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

  /** The id of the element that describes the select, such as its `<app-field-error>`. */
  readonly describedBy = input<string>();

  protected readonly listboxId = `app-select-${String(nextId++)}-listbox`;
  protected readonly value = signal<T | null>(null);
  protected readonly disabled = signal(false);
  protected readonly open = signal(false);

  protected readonly items = computed<readonly SelectItem<T>[]>(() =>
    this.options().map((option, index) => ({
      id: `${this.listboxId}-option-${String(index)}`,
      option,
      selected: option.value === this.value(),
    })),
  );

  protected readonly selectedLabel = computed(() => {
    const value = this.value();
    return this.options().find((option) => option.value === value)?.label ?? '';
  });

  private onChange: (value: T | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: T | null): void {
    this.value.set(value);
  }

  registerOnChange(fn: (value: T | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected toggle(): void {
    this.open.update((open) => !open);
  }

  protected close(): void {
    this.open.set(false);
    this.onTouched();
  }

  protected choose(option: SelectOption<T>): void {
    if (option.disabled) return;
    this.value.set(option.value);
    this.onChange(option.value);
    this.close();
  }
}
