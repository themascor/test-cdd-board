import { QuickAction } from '../../models/quick-action.model';

/** The Quick actions buttons, in the design's order (menu configuration, AC-DATA-01's exception). */
export const QUICK_ACTIONS: readonly QuickAction[] = [
  { id: 'new-submission', labelKey: 'dashboard.quickActions.newSubmission' },
  { id: 'quote-builder', labelKey: 'dashboard.quickActions.quoteBuilder' },
  { id: 'risk-models', labelKey: 'dashboard.quickActions.riskModels' },
  { id: 'documents-upload', labelKey: 'dashboard.quickActions.documentsUpload' },
];

/** The toast every Quick actions button shows: none has a screen to open (DEC-05). */
export const NOT_AVAILABLE_TOAST_KEY = 'common.toast.notAvailable';
