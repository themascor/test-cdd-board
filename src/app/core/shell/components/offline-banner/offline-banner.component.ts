import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The banner under the navigation bar while the browser is offline (AC-PWA-10). */
@Component({
  selector: 'app-offline-banner',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OfflineBannerComponent {}
