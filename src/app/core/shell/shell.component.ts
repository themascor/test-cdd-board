import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { ToastHostComponent } from '@shared/components/toast/components/toast-host/toast-host.component';

import { AppHeaderComponent } from './components/app-header/app-header.component';
import { NavBarComponent } from './components/nav-bar/nav-bar.component';
import { OfflineBannerComponent } from './components/offline-banner/offline-banner.component';
import { UpdatePromptComponent } from './components/update-prompt/update-prompt.component';

/**
 * The frame of every page: the header, the navigation bar, the offline banner (only while
 * offline) and the main landmark around the router outlet, then the toasts, with the new-version
 * prompt among them. The nav and the page sit in the design's content column: 137 px from the left
 * edge at 1920 px wide, at most 1657 px wide.
 */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    AppHeaderComponent,
    NavBarComponent,
    OfflineBannerComponent,
    ToastHostComponent,
    UpdatePromptComponent,
  ],
  templateUrl: './shell.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {}
