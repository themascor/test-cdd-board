import { ROLES } from '../../../auth/auth.constants';
import type { MenuItem } from '../../../../shared/components/menu/models/menu.model';

/** One menu item per role; an item's id is the role it switches to. */
export const AVATAR_MENU_ITEMS: readonly MenuItem[] = ROLES.map((role) => ({
  id: role,
  labelKey: `shell.header.roles.${role}`,
}));

/** The avatar button: a 48 px circle filled with the design's gradient, the initials in white. */
export const AVATAR_TRIGGER_CLASS =
  'flex size-12 cursor-pointer items-center justify-center rounded-full bg-linear-to-bl from-primary-strong to-primary-strong/30 text-base font-medium text-text-on-primary';
