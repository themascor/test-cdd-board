/**
 * A goal measured against one target where lower is better, drawn as a bar with a target marker:
 * the loss ratio (AC-DASH-06). Values are percentages (`48.2` is 48.2%).
 */
export interface MarkerGoal {
  kind: 'marker';
  actual: number;
  target: number;
}

/**
 * A goal measured against a target range, drawn as a bar with the range marked: the renewal
 * retention (AC-DASH-06). Values are percentages.
 */
export interface BandGoal {
  kind: 'band';
  actual: number;
  targetMin: number;
  targetMax: number;
}

/**
 * A goal measured as progress towards a target amount, drawn as a filled bar: new business and
 * annual GWP (AC-DASH-06). Values are dollars.
 */
export interface ProgressGoal {
  kind: 'progress';
  actual: number;
  target: number;
}

/** A colour role of a bar segment, a marker or a status line. */
export type MeterTone = 'success' | 'warning' | 'danger';

/** What a goal meter draws. */
export type Goal = MarkerGoal | BandGoal | ProgressGoal;
