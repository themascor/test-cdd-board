import { LINE_ICONS } from '../../../../shared/models/line-icons';
import { DEFAULT_TONE, ICON_TONES } from './policy-cards.constants';
import type { LineStyle } from './models/policy-card.model';

/** The icon and colour that draw a line of business; none for a line the Spec doesn't list. */
export function lineStyle(lob: string): LineStyle | undefined {
  if (!Object.hasOwn(LINE_ICONS, lob)) {
    return undefined;
  }
  const icon = LINE_ICONS[lob as keyof typeof LINE_ICONS];
  return { icon, tone: ICON_TONES[icon] ?? DEFAULT_TONE };
}
