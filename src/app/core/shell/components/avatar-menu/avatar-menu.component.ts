import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { MenuComponent } from '../../../../shared/components/menu/menu.component';
import type { MenuItem } from '../../../../shared/components/menu/models/menu.model';
import { ROLES } from '../../../auth/auth.constants';
import { RoleStore } from '../../../auth/role.store';
import { AVATAR_MENU_ITEMS, AVATAR_TRIGGER_CLASS } from './avatar-menu.constants';

/**
 * The avatar button in the header: the session's initials, opening the shared menu to switch the
 * role between Underwriter and Viewer (AC-SHELL-03). The role store keeps the choice.
 */
@Component({
  selector: 'app-avatar-menu',
  imports: [MenuComponent, TranslatePipe],
  templateUrl: './avatar-menu.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvatarMenuComponent {
  /** The signed-in user's initials. */
  readonly initials = input.required<string>();

  protected readonly items = AVATAR_MENU_ITEMS;
  protected readonly triggerClass = AVATAR_TRIGGER_CLASS;

  private readonly roles = inject(RoleStore);

  /** Switches to the role of the chosen item. */
  protected choose(item: MenuItem): void {
    const role = ROLES.find((candidate) => candidate === item.id);
    if (role) this.roles.setRole(role);
  }
}
