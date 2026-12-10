import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, CdkOverlayOrigin } from '@angular/cdk/overlay';
import {
  booleanAttribute,
  computed,
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { debounceTime, distinctUntilChanged, map, Subject } from 'rxjs';

import { OfflineDisabledDirective } from '@shared/directives/offline-disabled/offline-disabled.directive';

import { MenuComponent } from '../menu/menu.component';
import type { MenuItem } from '../menu/models/menu.model';
import {
  BUTTON_CLASS,
  NEW_BUTTON_CLASS,
  SEARCH_DEBOUNCE_MS,
  SEARCH_FIELD_CLASS,
  SORT_ORDERS,
} from './list-toolbar.constants';
import { sortItemId } from './list-toolbar.utils';
import type { ToolbarOption, ToolbarSortChoice } from './models/list-toolbar.model';

/**
 * The toolbar of a list card: a search field that emits the trimmed term once typing has paused,
 * a Filter button that opens a panel with the caller's selects, Sort and Group menus built from
 * the caller's options, and an optional "+ New" button.
 *
 * The caller projects its selects into the panel with the attribute `toolbarFilters`.
 */
@Component({
  selector: 'app-list-toolbar',
  imports: [
    CdkConnectedOverlay,
    CdkOverlayOrigin,
    CdkTrapFocus,
    MenuComponent,
    OfflineDisabledDirective,
    TranslatePipe,
  ],
  templateUrl: './list-toolbar.component.html',
  styleUrl: './list-toolbar.component.css',
  host: { class: 'flex items-center gap-2' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListToolbar {
  /** Translation key of the search field's accessible name. */
  readonly searchLabelKey = input('common.listToolbar.search');
  /** Translation key of the search field's placeholder. */
  readonly searchPlaceholderKey = input('common.listToolbar.search');
  /** The search term the field starts with, such as one restored from the address. */
  readonly term = input('');
  /** Shows the Filter button and its panel. */
  readonly showFilter = input(true, { transform: booleanAttribute });
  /** The fields the Sort menu offers, each ascending or descending; no options, no button. */
  readonly sortOptions = input<readonly ToolbarOption[]>([]);
  /** The choices of the Group menu; no options, no button. */
  readonly groupOptions = input<readonly ToolbarOption[]>([]);
  /** Shows the "+ New" button. */
  readonly showNew = input(false, { transform: booleanAttribute });

  /** Offline, "+ New" is `aria-disabled` and shows the offline tooltip (AD-38). */
  readonly newNeedsNetwork = input(false, { transform: booleanAttribute });

  /** Emits the trimmed search term, 300 ms after the last keystroke. */
  readonly termChanged = output<string>();
  /** Emits the field and direction chosen in the Sort menu. */
  readonly sortChosen = output<ToolbarSortChoice>();
  /** Emits the `id` of the option chosen in the Group menu. */
  readonly groupChosen = output<string>();
  /** Emits when "+ New" is pressed. */
  readonly newClicked = output();

  protected readonly searchFieldClass = SEARCH_FIELD_CLASS;
  protected readonly buttonClass = BUTTON_CLASS;
  protected readonly newButtonClass = NEW_BUTTON_CLASS;
  protected readonly filtersOpen = signal(false);
  private readonly typed = new Subject<string>();

  /** The Sort menu's entries: each option once ascending and once descending. */
  private readonly sortEntries = computed(() =>
    this.sortOptions().flatMap((option) =>
      SORT_ORDERS.map(({ order, suffixKey }) => ({
        item: {
          id: sortItemId(option.id, order),
          labelKey: option.labelKey,
          suffixKey,
        } satisfies MenuItem,
        choice: { field: option.id, order } satisfies ToolbarSortChoice,
      })),
    ),
  );
  protected readonly sortItems = computed<readonly MenuItem[]>(() =>
    this.sortEntries().map((entry) => entry.item),
  );
  protected readonly groupItems = computed<readonly MenuItem[]>(() => this.groupOptions());

  constructor() {
    this.typed
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        map((value) => value.trim()),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((term) => {
        this.termChanged.emit(term);
      });
  }

  protected onInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.typed.next(event.target.value);
  }

  protected toggleFilters(): void {
    this.filtersOpen.update((open) => !open);
  }

  protected closeFilters(): void {
    this.filtersOpen.set(false);
  }

  /** A click on the Filter button toggles the panel in its own handler. */
  protected closeOnOutsideClick(event: MouseEvent, button: HTMLElement): void {
    if (!(event.target instanceof Node && button.contains(event.target))) this.closeFilters();
  }

  protected onPanelKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeFilters();
    }
  }

  protected onSortChosen(item: MenuItem): void {
    const entry = this.sortEntries().find((candidate) => candidate.item.id === item.id);
    if (entry) this.sortChosen.emit(entry.choice);
  }
}
