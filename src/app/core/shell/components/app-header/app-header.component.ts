import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The page's `header` landmark, 96 px tall as in the designs. The shell places it; its content
 * (greeting, search, avatar) is T-13's.
 */
@Component({
  selector: 'app-app-header',
  template: '<header class="h-24"></header>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeaderComponent {}
