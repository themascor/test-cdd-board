import { booleanAttribute, ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { ToolbarOption, ToolbarSortChoice } from './list-toolbar.model';

/**
 * The toolbar of a list card: a search field that emits the trimmed term once typing has paused,
 * a Filter button that opens a panel with the caller's selects, Sort and Group menus built from
 * the caller's options, and an optional "+ New" button.
 *
 * The caller projects its selects into the panel with the attribute `toolbarFilters`.
 */
@Component({
  selector: 'app-list-toolbar',
  templateUrl: './list-toolbar.component.html',
  host: { class: 'flex items-center gap-2' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListToolbar {
  /** Translation key of the search field's label and placeholder. */
  readonly searchLabelKey = input('common.listToolbar.search');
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

  /** Emits the trimmed search term, 300 ms after the last keystroke. */
  readonly termChanged = output<string>();
  /** Emits the field and direction chosen in the Sort menu. */
  readonly sortChosen = output<ToolbarSortChoice>();
  /** Emits the `id` of the option chosen in the Group menu. */
  readonly groupChosen = output<string>();
  /** Emits when "+ New" is pressed. */
  readonly newClicked = output();
}
