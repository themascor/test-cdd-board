import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The frame of every page: the header, the navigation bar, the main landmark and the toasts. */
@Component({
  selector: 'app-shell',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {}
