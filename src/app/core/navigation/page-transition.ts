import type { PageTransitionInfo } from './models/page-transition.model';

/** Skips the router's view transition unless the navigation changes the page component. */
export function onPageTransitionCreated(_info: PageTransitionInfo): void {
  throw new Error('not implemented');
}
