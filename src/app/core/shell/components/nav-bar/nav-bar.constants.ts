import type { NavTab } from './models/nav-tab.model';

/** A click on an arrow button scrolls the row by this share of its visible width. */
export const SCROLL_STEP_RATIO = 0.8;

/** How far the tab row reaches past the bar on each side, in px: the room the focus ring needs. */
export const ROW_BLEED_PX = 4;

/** Scroll positions this close to an end count as the end, in px (fractional pixels). */
export const SCROLL_TOLERANCE_PX = 1;

/**
 * The navigation bar's tabs, in order (DEC-03). This is navigation configuration, not data
 * (AC-DATA-01). Accounts links to My accounts on the Dashboard (DEC-06, AD-16) but is active
 * only on an account's own page.
 */
export const NAV_TABS: readonly NavTab[] = [
  {
    id: 'dashboard',
    labelKey: 'shell.nav.tabs.dashboard',
    icon: 'nav-dashboard',
    link: '/dashboard',
    activePath: '/dashboard',
  },
  {
    id: 'accounts',
    labelKey: 'shell.nav.tabs.accounts',
    icon: 'nav-accounts',
    link: '/dashboard',
    fragment: 'my-accounts',
    activePath: '/accounts',
  },
  {
    id: 'brokers',
    labelKey: 'shell.nav.tabs.brokers',
    icon: 'nav-brokers',
    link: '/brokers',
    activePath: '/brokers',
  },
  {
    id: 'submissions',
    labelKey: 'shell.nav.tabs.submissions',
    icon: 'nav-submissions',
    link: '/submissions',
    activePath: '/submissions',
  },
  {
    id: 'organizations',
    labelKey: 'shell.nav.tabs.organizations',
    icon: 'nav-organizations',
    link: '/organizations',
    activePath: '/organizations',
  },
  {
    id: 'goals-rules',
    labelKey: 'shell.nav.tabs.goalsRules',
    icon: 'nav-goals',
    link: '/goals-rules',
    activePath: '/goals-rules',
  },
  {
    id: 'admin',
    labelKey: 'shell.nav.tabs.admin',
    icon: 'nav-admin',
    link: '/admin',
    activePath: '/admin',
  },
];
