import { withViewTransitions, type ViewTransitionsFeature } from '@angular/router';

import type { PageTransitionInfo, RouteNode } from './models/page-transition.model';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Skips the router's view transition unless the navigation changes the page component, and
 * always under reduced motion. Query-param changes and the routed dialogs, which are child routes
 * of their page, keep the page component and so skip it (DEC-58). Without
 * `document.startViewTransition` the router never calls this and just navigates.
 */
export function onPageTransitionCreated(info: PageTransitionInfo): void {
  if (prefersReducedMotion() || pageComponent(info.from) === pageComponent(info.to)) {
    info.transition.skipTransition();
  }
}

function prefersReducedMotion(): boolean {
  return matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** The component of the deepest primary route that has one: the page, even under a dialog route. */
function pageComponent(root: RouteNode): RouteNode['component'] {
  let component = root.component;
  for (let node = root.firstChild; node; node = node.firstChild) {
    component = node.component ?? component;
  }
  return component;
}

/** The router feature that turns on view transitions with the page transition's skips (AD-29); the first navigation of the app starts none. */
export function withPageTransition(): ViewTransitionsFeature {
  return withViewTransitions({
    skipInitialTransition: true,
    onViewTransitionCreated: onPageTransitionCreated,
  });
}
