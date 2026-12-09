/** What the template draws for one line of the Exposure Distribution chart. */
export interface ExposureBar {
  /** Gives `@for` its track key: the line of business, unique within the chart. */
  id: string;
  /** The line of business: `Marine Cargo`. */
  line: string;
  /** The share as shown: `71.4%`. It is also the length of the bar's fill. */
  shareText: string;
}
