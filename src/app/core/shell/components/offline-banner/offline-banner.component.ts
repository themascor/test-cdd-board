import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { NetworkStatus } from '@core/network/network-status';

/**
 * The banner under the navigation bar while the browser is offline (AC-PWA-10, DEC-67): a status
 * region styled like Needs Attention, a `color.warning` border on `color.surface`. Online it isn't
 * rendered, so it pushes the page down only while it shows.
 */
@Component({
  selector: 'app-offline-banner',
  imports: [TranslatePipe],
  templateUrl: './offline-banner.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OfflineBannerComponent {
  protected readonly online = inject(NetworkStatus).online;
}
