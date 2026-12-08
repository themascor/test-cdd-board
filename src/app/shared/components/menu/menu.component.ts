import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { MenuItem } from './models/menu.model';

/**
 * A button that opens a menu of `items` (AD-15: `@angular/cdk/menu`). Choosing an item emits it
 * and closes the menu; Escape closes it too, and focus returns to the button (AC-A11Y-06).
 * The button's content is projected, so an icon, initials or a label can sit inside it.
 */
@Component({
  selector: 'app-menu',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuComponent {
  /** The choices, in the order shown. */
  readonly items = input.required<readonly MenuItem[]>();
  /** Translation key of the button's and the menu's accessible name, for an icon-only button. */
  readonly triggerLabelKey = input<string>();
  /** Tailwind classes for the button, replacing the default look. */
  readonly triggerClass = input('');
  /** Emits the item the person chose. */
  readonly chosen = output<MenuItem>();
}
