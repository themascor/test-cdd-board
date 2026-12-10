import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { OfflineDisabledDirective } from '@shared/directives/offline-disabled/offline-disabled.directive';

import { MENU_ITEM_CLASS, MENU_TRIGGER_CLASS } from './menu.constants';
import type { MenuItem } from './models/menu.model';

/**
 * A button that opens a menu of `items` (AD-15: `@angular/cdk/menu`). Choosing an item emits it
 * and closes the menu; Escape closes it too, and focus returns to the button.
 * The button's content is projected, so an icon, initials or a label can sit inside it.
 */
@Component({
  selector: 'app-menu',
  imports: [
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuItem,
    NgTemplateOutlet,
    OfflineDisabledDirective,
    TranslatePipe,
  ],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block' },
})
export class MenuComponent {
  protected readonly itemClass = MENU_ITEM_CLASS;

  /** The choices, in the order shown. */
  readonly items = input.required<readonly MenuItem[]>();
  /** Translation key of the button's and the menu's accessible name, for an icon-only button. */
  readonly triggerLabelKey = input<string>();
  /** Tailwind classes for the button, replacing the default look. */
  readonly triggerClass = input(MENU_TRIGGER_CLASS);
  /**
   * The ids of the items that change data (AD-38): offline each is `aria-disabled`, shows the
   * offline tooltip and can't be chosen.
   * Leave an item that is also `disabled` out of this list: both `cdkMenuItem` and the directive
   * bind `aria-disabled` on the item, and the directive's binding clears it online.
   */
  readonly offlineDisabledIds = input<readonly string[]>([]);
  /** Emits the item the person chose. */
  readonly chosen = output<MenuItem>();
}
