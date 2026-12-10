import {
  SKELETON_BORDER_PX,
  SKELETON_HEADING_GAP_PX,
  SKELETON_HEADING_PX,
  SKELETON_ITEM,
  SKELETON_LAST_LINE_WIDTH_PERCENT,
  SKELETON_LINE_WIDTHS_PERCENT,
  SKELETON_PADDING_PX,
} from '../../data-state.constants';
import type { SkeletonItem, SkeletonShape } from '../../models/data-state.model';

/** The rows or lines that fit under the heading bar of a card `height` px tall; at least one. */
export function skeletonItems(shape: SkeletonShape, height: number): SkeletonItem[] {
  const { height: itemHeight, gap } = SKELETON_ITEM[shape];
  const chrome = 2 * (SKELETON_BORDER_PX + SKELETON_PADDING_PX) + SKELETON_HEADING_PX;
  const room = height - chrome - SKELETON_HEADING_GAP_PX;
  const count = Math.max(1, Math.floor((room + gap) / (itemHeight + gap)));
  return Array.from({ length: count }, (_, id) => ({ id, width: lineWidth(id, count) }));
}

/** A line's width: the widths in turn, and a short last line when there is more than one. */
function lineWidth(index: number, count: number): number {
  if (count > 1 && index === count - 1) return SKELETON_LAST_LINE_WIDTH_PERCENT;
  return SKELETON_LINE_WIDTHS_PERCENT[index % SKELETON_LINE_WIDTHS_PERCENT.length] ?? 100;
}
