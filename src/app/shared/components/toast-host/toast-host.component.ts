import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The toasts on screen, announced to assistive technology and animated in and out. */
@Component({
  selector: 'app-toast-host',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastHostComponent {}
