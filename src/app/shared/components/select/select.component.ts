import { ListKeyManager } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, CdkOverlayOrigin } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  forwardRef,
  inject,
  Injector,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { IconComponent } from '../icon/icon.component';
import { SelectItem, SelectOption } from './select.model';

let nextId = 0;

/**
 * A custom select (AC-UI-04): a combobox button that opens a listbox in a CDK overlay. It is a
 * `ControlValueAccessor`, so it works in Reactive and template-driven forms (AC-POL-09).
 *
 * Focus stays on the combobox while the list is open; the keys move an active option that the
 * combobox points at with `aria-activedescendant` (AC-A11Y-05).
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
  /** Tells whether an option's value is the written value; `Object.is` unless the values are objects. */
  readonly compareWith = input<(a: T | null, b: T | null) => boolean>(Object.is);
  /** Marks the select as holding an invalid value (`aria-invalid`). */
  readonly invalid = input(false);

  protected readonly listboxId = `app-select-${String(nextId++)}-listbox`;
  protected readonly value = signal<T | null>(null);
  protected readonly disabled = signal(false);
  protected readonly open = signal(false);
  /** The width of the combobox, which the list takes as its minimum. */
  protected readonly listWidth = signal(0);
  private readonly activeIndex = signal<number | null>(null);

  protected readonly items = computed<readonly SelectItem<T>[]>(() =>
    this.options().map((option, index) => ({
      id: `${this.listboxId}-option-${String(index)}`,
      option,
      selected: this.compareWith()(option.value, this.value()),
      disabled: option.disabled === true,
    })),
  );

  /** The DOM id of the option the keys are on, which the combobox points at. */
  protected readonly activeId = computed(() => {
    const index = this.activeIndex();
    return this.open() && index !== null ? this.items()[index]?.id : undefined;
  });

  protected readonly selectedLabel = computed(() => {
    const value = this.value();
    const same = this.compareWith();
    return this.options().find((option) => same(option.value, value))?.label ?? '';
  });

  private readonly keys = new ListKeyManager<SelectItem<T>>(this.items, inject(Injector));

  private onChange: (value: T | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor() {
    this.keys.change.pipe(takeUntilDestroyed()).subscribe((index) => {
      this.activeIndex.set(index);
    });
    // Keeps the active option inside the visible part of a long list.
    effect(() => {
      const id = this.activeId();
      if (id)
        requestAnimationFrame(() => {
          scrollOptionIntoView(this.listboxId, id);
        });
    });
  }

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

  protected toggle(trigger: HTMLElement): void {
    if (this.open()) this.close();
    else this.openList(trigger);
  }

  protected openList(trigger: HTMLElement): void {
    this.listWidth.set(trigger.getBoundingClientRect().width);
    this.open.set(true);
    // Starts on the selected option, else on the first one that can be chosen.
    const selected = this.items().findIndex((item) => item.selected && !item.disabled);
    this.keys.setActiveItem(-1);
    if (selected >= 0) this.keys.setActiveItem(selected);
    else this.keys.setFirstItemActive();
  }

  protected close(): void {
    this.open.set(false);
    this.onTouched();
  }

  protected closeOnOutsideClick(event: MouseEvent, trigger: HTMLElement): void {
    // A click on the combobox itself toggles the list in its own handler.
    if (!(event.target instanceof Node && trigger.contains(event.target))) this.close();
  }

  protected choose(option: SelectOption<T>): void {
    if (option.disabled) return;
    this.value.set(option.value);
    this.onChange(option.value);
    this.close();
  }

  protected onBlur(): void {
    if (!this.open()) this.onTouched();
  }

  protected onKeydown(event: KeyboardEvent, trigger: HTMLElement): void {
    if (this.disabled()) return;
    const key = event.key;
    if (!this.open()) {
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault();
        this.openList(trigger);
      }
      return;
    }
    switch (key) {
      case 'Enter':
      case ' ': {
        // Instead of the button's own click, which would toggle the list again.
        event.preventDefault();
        this.chooseActive();
        break;
      }
      case 'Escape': {
        // Closes the list only, not the dialog or panel the select sits in.
        event.preventDefault();
        event.stopPropagation();
        this.close();
        break;
      }
      case 'Tab': {
        this.chooseActive();
        break;
      }
      case 'ArrowDown': {
        event.preventDefault();
        this.keys.setNextItemActive();
        break;
      }
      case 'ArrowUp': {
        event.preventDefault();
        this.keys.setPreviousItemActive();
        break;
      }
      case 'Home': {
        event.preventDefault();
        this.keys.setFirstItemActive();
        break;
      }
      case 'End': {
        event.preventDefault();
        this.keys.setLastItemActive();
        break;
      }
    }
  }

  private chooseActive(): void {
    const item = this.keys.activeItem;
    if (item) this.choose(item.option);
    else this.close();
  }
}

/** Scrolls the list, and nothing else, just far enough to show the option. */
function scrollOptionIntoView(listboxId: string, optionId: string): void {
  const listbox = document.getElementById(listboxId);
  const option = document.getElementById(optionId);
  if (!listbox || !option) return;
  if (option.offsetTop < listbox.scrollTop) {
    listbox.scrollTop = option.offsetTop;
  } else if (option.offsetTop + option.offsetHeight > listbox.scrollTop + listbox.clientHeight) {
    listbox.scrollTop = option.offsetTop + option.offsetHeight - listbox.clientHeight;
  }
}
