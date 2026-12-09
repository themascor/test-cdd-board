import type { ToolbarOption } from '@shared/components/list-toolbar/models/list-toolbar.model';

import type { LabelsByKey, StatusChoice } from './models/messages.model';

/** The height of the cards' area in the section, in px: the loading skeleton's height. */
export const CARDS_AREA_HEIGHT_PX = 575;

/** The Group menu's options. Each id is a `MessageGrouping`. */
export const GROUP_OPTIONS: readonly ToolbarOption[] = [
  { id: 'none', labelKey: 'account.communication.groupOptions.none' },
  { id: 'status', labelKey: 'account.communication.groupOptions.status' },
];

/** The Status select's choices. */
export const STATUS_CHOICES: readonly StatusChoice[] = [
  { value: null, labelKey: 'account.communication.filters.all' },
  { value: 'new', labelKey: 'account.communication.filters.new' },
  { value: 'responded', labelKey: 'account.communication.filters.responded' },
];

/** The labels before the translations have arrived. */
export const NO_LABELS: LabelsByKey = {};
