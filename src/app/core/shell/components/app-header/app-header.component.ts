import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, map } from 'rxjs';

import { WorkQueueStatus } from '../../../../api/generated';
import { AvatarMenuComponent } from '../avatar-menu/avatar-menu.component';
import { ReferenceDataService } from '../../../data/reference-data.service';
import { DASHBOARD_PATH } from './app-header.constants';

/** The path of a URL: no query string, no fragment. */
function pathOf(url: string): string {
  return url.split(/[?#]/)[0] ?? '';
}

/**
 * The page's `header` landmark, 96 px tall as in the designs: the greeting with the number of
 * open tasks (AC-SHELL-01), then the search and the avatar menu. The shell places it.
 */
@Component({
  selector: 'app-app-header',
  imports: [AvatarMenuComponent, TranslatePipe],
  templateUrl: './app-header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeaderComponent {
  private readonly data = inject(ReferenceDataService);
  private readonly router = inject(Router);

  // The session and the work queue are cached and shared with the rest of the app (AC-DATA-09).
  private readonly session = rxResource({ stream: () => this.data.session$ });
  private readonly workQueue = rxResource({ stream: () => this.data.workQueue$ });

  private readonly path = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => pathOf(event.urlAfterRedirects)),
    ),
    { initialValue: pathOf(this.router.url) },
  );

  /** The signed-in user's first name, once the session has loaded. */
  protected readonly name = computed(() =>
    this.session.hasValue() ? this.session.value().name : null,
  );

  /** The signed-in user's initials, once the session has loaded. */
  protected readonly initials = computed(() =>
    this.session.hasValue() ? this.session.value().initials : null,
  );

  /**
   * The session's open tasks (DEC-14): the work queue items assigned to the session whose status
   * isn't Completed. `null` until both have loaded.
   */
  protected readonly openTaskCount = computed(() => {
    if (!this.session.hasValue() || !this.workQueue.hasValue()) return null;
    const sessionId = this.session.value().id;
    return this.workQueue
      .value()
      .filter((item) => item.assigneeId === sessionId && item.status !== WorkQueueStatus.Completed)
      .length;
  });

  /** Searches My accounts for the trimmed term: `/dashboard?q=<term>`, or no `q` when it's empty (DEC-07). */
  protected search(term: string): void {
    void this.router.navigate([DASHBOARD_PATH], { queryParams: { q: term.trim() || null } });
  }

  /** The greeting is the page's `h1` on the Dashboard only (AD-17). */
  protected readonly isDashboard = computed(() => this.path() === DASHBOARD_PATH);
}
