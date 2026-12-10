/**
 * What a skeleton sketches under its heading bar (DEC-77): `rows` for tables and lists, `lines`
 * for text and other blocks.
 */
export type SkeletonShape = 'rows' | 'lines';

/** One block-row or line of a skeleton, as the template draws it. */
export interface SkeletonItem {
  readonly id: number;
  /** The share of the card's width the line takes, in percent. */
  readonly width: number;
}
