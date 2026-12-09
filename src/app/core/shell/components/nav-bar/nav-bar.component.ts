import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, map } from 'rxjs';

import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { NAV_TABS, SCROLL_STEP_RATIO, SCROLL_TOLERANCE_PX } from './nav-bar.constants';

/** How far the tab row reaches past the bar on each side, in px: the room the focus ring needs. */
const ROW_BLEED_PX = 4;

/** The path of a URL: no query string, no fragment. */
function pathOf(url: string): string {
  return url.split(/[?#]/)[0] ?? '';
}

/**
 * The navigation bar: a tab for each section, the current one marked with `aria-current="page"`
 * and the active fill (AC-SHELL-04). When the tabs don't all fit, "Scroll tabs left" and
 * "Scroll tabs right" buttons appear and scroll the row (AC-SHELL-07).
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

  private readonly nav = viewChild.required<ElementRef<HTMLElement>>('nav');
  private readonly row = viewChild.required<ElementRef<HTMLElement>>('row');

  /** Whether the tabs are wider than the bar, so the arrow buttons show. */
  protected readonly overflowing = signal(false);
  protected readonly canScrollLeft = signal(false);
  protected readonly canScrollRight = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.measure();
      // The bar's width changes with the window, the row's with the arrow buttons, and a tab's
      // with its label (which arrives after the translations load).
      const observer = new ResizeObserver(() => {
        this.measure();
      });
      observer.observe(this.nav().nativeElement);
      observer.observe(this.row().nativeElement);
      for (const tab of this.row().nativeElement.children) observer.observe(tab);
      destroyRef.onDestroy(() => {
        observer.disconnect();
      });
    });
  }

  /** Reads how far the row scrolls and whether the tabs overflow the bar. */
  protected measure(): void {
    const row = this.row().nativeElement;
    // The row's own width shrinks while the arrows show, so overflow is judged against the bar:
    // the row reaches 4 px past it on each side (for the focus ring).
    this.overflowing.set(row.scrollWidth > this.nav().nativeElement.clientWidth + 2 * ROW_BLEED_PX);
    this.canScrollLeft.set(row.scrollLeft > SCROLL_TOLERANCE_PX);
    this.canScrollRight.set(
      row.scrollLeft + row.clientWidth < row.scrollWidth - SCROLL_TOLERANCE_PX,
    );
  }

  /** Scrolls the row by most of its width, left (-1) or right (1). */
  protected scroll(direction: -1 | 1): void {
    const row = this.row().nativeElement;
    row.scrollBy({ left: direction * row.clientWidth * SCROLL_STEP_RATIO });
  }

  /** The id of the current tab: the first whose path the page is on or under (DEC-06). */
  protected readonly currentTabId = computed(() => {
    const path = this.path();
    return this.tabs.find((tab) => path === tab.activePath || path.startsWith(`${tab.activePath}/`))
      ?.id;
  });
}
