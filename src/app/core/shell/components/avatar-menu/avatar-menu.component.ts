import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The avatar button in the header: the session's initials, opening a menu to switch the role
 * between Underwriter and Viewer (AC-SHELL-03).
 */
@Component({
  selector: 'app-avatar-menu',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvatarMenuComponent {
  /** The signed-in user's initials. */
  readonly initials = input.required<string>();
}
