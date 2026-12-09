import type { DetailsNavConfig } from './models/details-nav.model';

/** The only panel Account Details has (DEC-21), and the id AD-16's "See all factors" scrolls to. */
export const WINNABILITY_ID = 'winnability';

/**
 * The side navigation as designed: three sections with fixed counts, the first expanded over its
 * four items (DEC-21). Navigation configuration, AC-DATA-01's exception. Only Winnability opens
 * a panel; every other entry shows the info toast.
 */
export const DETAILS_NAV: readonly DetailsNavConfig[] = [
  {
    id: 'decision-support',
    labelKey: 'account.details.sections.decisionSupport',
    count: 4,
    expanded: true,
    items: [
      { id: WINNABILITY_ID, labelKey: 'account.details.items.winnability' },
      { id: 'exposure-review', labelKey: 'account.details.items.exposureReview' },
      { id: 'portfolio-strategy', labelKey: 'account.details.items.portfolioStrategy' },
      { id: 'broker-analytics', labelKey: 'account.details.items.brokerAnalytics' },
    ],
  },
  {
    id: 'risk-assessment',
    labelKey: 'account.details.sections.riskAssessment',
    count: 6,
    expanded: false,
    items: [],
  },
  {
    id: 'documents-compliance',
    labelKey: 'account.details.sections.documentsCompliance',
    count: 2,
    expanded: false,
    items: [],
  },
];

/** The toast an entry without a panel shows (DEC-05). */
export const NOT_AVAILABLE_TOAST_KEY = 'common.toast.notAvailable';
