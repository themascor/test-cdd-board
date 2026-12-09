import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, map } from 'rxjs';

import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { NAV_TABS } from './nav-bar.constants';
import type { NavTab } from './models/nav-tab.model';

/** The path of a URL: no query string, no fragment. */
function pathOf(url: string): string {
  return url.split(/[?#]/)[0] ?? '';
}

/**
 * The navigation bar: a tab for each section, the current one marked with `aria-current="page"`
 * and the active fill (AC-SHELL-04).
 */
@Component({
  selector: 'app-nav-bar',
  imports: [RouterLink, TranslatePipe, IconComponent],
  templateUrl: './nav-bar.component.html',
  styleUrl: './nav-bar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavBarComponent {
  protected readonly tabs = NAV_TABS;

  private readonly router = inject(Router);
  private readonly path = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => pathOf(event.urlAfterRedirects)),
    ),
    { initialValue: pathOf(this.router.url) },
  );

  /** A tab is current on its own path and on every path under it (DEC-06). */
  protected isCurrent(tab: NavTab): boolean {
    const path = this.path();
    return path === tab.activePath || path.startsWith(`${tab.activePath}/`);
  }
}
