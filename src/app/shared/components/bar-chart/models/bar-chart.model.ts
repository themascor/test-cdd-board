/** One bar of a horizontal bar chart. */
export interface BarDatum {
  /** Gives `@for` its track key; unique within one chart. */
  id: string;
  /** What the bar measures, already translated (`Your score`). */
  label: string;
  /** The bar's length is this value's share of the chart's maximum. */
  value: number;
  /** The value as shown beside the label and in the text alternative (`82%`). */
  valueText: string;
  /** The bar's text in the main text colour, not the subtle one. */
  highlighted?: boolean;
}

/** What the template draws for one bar. */
export interface BarView {
  id: string;
  /** The bar's place in the chart, from 1. */
  number: number;
  /** What the bar measures. */
  label: string;
  /** The value as shown. */
  valueText: string;
  /** `<label>: <value>`, shown beside the bar. */
  text: string;
  /** The `d` of the bar's fill; empty for a bar of no length. */
  fillPath: string;
  /** The fill's length in pixels. */
  width: number;
  highlighted: boolean;
}

/** How a chart lays its bars out. */
export type BarChartVariant = 'position' | 'factor';

/** The colour of a chart's bars. */
export type BarChartTone = 'primary' | 'success' | 'warning';
