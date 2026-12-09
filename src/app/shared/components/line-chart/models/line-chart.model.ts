/** One point of a line chart: where it sits on the x axis (its label) and its value. */
export interface LinePoint {
  /** Gives `@for` its track key; unique within one chart. */
  id: string;
  /** The x axis label, already translated (`Jan`, `Now`). */
  label: string;
  value: number;
  /** The value as the text alternative shows it (`82%`). */
  valueText: string;
}

/** A tick on the x axis: a label under the point it names. */
export interface LineChartTick {
  id: string;
  label: string;
  /** The tick's x in the chart's own units. */
  x: number;
}

/** What the template draws: the line's path and the x axis ticks. */
export interface LineChartView {
  /** The `d` of the line; empty without points. */
  path: string;
  ticks: readonly LineChartTick[];
}
