/** One row of a chart's text alternative: what a mark is called and its value, as shown. */
export interface ChartTableRow {
  /** Gives `@for` its track key; unique within one table. */
  id: string;
  label: string;
  /** The value as the chart shows it (`82%`). */
  valueText: string;
}
