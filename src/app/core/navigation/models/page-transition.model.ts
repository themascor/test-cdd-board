import type { Type } from '@angular/core';

/** What the page transition reads of a route snapshot: its component and its primary child. */
export interface RouteNode {
  readonly component: Type<unknown> | null;
  readonly firstChild: RouteNode | null;
}

/** What the page transition reads of the router's view transition info. */
export interface PageTransitionInfo {
  readonly transition: { skipTransition(): void };
  readonly from: RouteNode;
  readonly to: RouteNode;
}
