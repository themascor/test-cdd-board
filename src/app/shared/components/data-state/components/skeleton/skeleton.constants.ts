import type { SkeletonShape } from '../../models/data-state.model';

/** The skeleton card's border, in pixels (`border`). */
export const SKELETON_BORDER_PX = 1;

/** The space between the skeleton card's border and its blocks, in pixels (`p-5`). */
export const SKELETON_PADDING_PX = 20;

/** The height of the heading bar, in pixels. */
export const SKELETON_HEADING_PX = 20;

/** The space between the heading bar and the first row or line, in pixels. */
export const SKELETON_HEADING_GAP_PX = 16;

/** The height of one row or line of each shape, and the space between two of them, in pixels. */
export const SKELETON_ITEM: Readonly<Record<SkeletonShape, { height: number; gap: number }>> = {
  rows: { height: 24, gap: 16 },
  lines: { height: 12, gap: 12 },
};

/** The width of the heading bar, and of the last line of text, in percent of the card. */
export const SKELETON_HEADING_WIDTH_PERCENT = 40;
export const SKELETON_LAST_LINE_WIDTH_PERCENT = 60;

/** The widths text lines take in turn, in percent of the card; the last line is shorter. */
export const SKELETON_LINE_WIDTHS_PERCENT: readonly number[] = [100, 94, 97, 88];
