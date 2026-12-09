import { MeterTone } from './goal.model';

/** One coloured stretch of a gauge bar; `width` is a percentage of the bar. */
export interface BarSegment {
  /** Tells the segments of one bar apart. */
  id: string;
  tone: MeterTone;
  width: number;
}

/** What a meter shows for a goal with a target marker. Positions are percentages of the bar. */
export interface MarkerView {
  kind: 'marker';
  valueNow: number;
  valueMin: number;
  valueMax: number;
  segments: BarSegment[];
  valuePosition: number;
  /** The text colour utility that reads on the stretch of the bar the value label sits on. */
  valueLabelClass: string;
  targetPosition: number;
  actualText: string;
  targetText: string;
  deltaText: string;
  statusKey: string;
  nameKey: string;
  /** The values the accessible name's translation takes, besides the label. */
  nameValues: Record<string, string>;
  tone: MeterTone;
}

/** What a meter shows for a goal with a target range. Positions are percentages of the bar. */
export interface BandView {
  kind: 'band';
  valueNow: number;
  valueMin: number;
  valueMax: number;
  segments: BarSegment[];
  valuePosition: number;
  /** The text colour utility that reads on the stretch of the bar the value label sits on. */
  valueLabelClass: string;
  /** The middle of the target range. */
  targetPosition: number;
  actualText: string;
  /** The range's lower end, without a unit. */
  targetMinText: string;
  /** The range's upper end, with its unit. */
  targetMaxText: string;
  /** The whole range, for the accessible name. */
  targetText: string;
  statusKey: string;
  nameKey: string;
  /** The values the accessible name's translation takes, besides the label. */
  nameValues: Record<string, string>;
  tone: MeterTone;
}

/** What a meter shows for a goal with a target amount. */
export interface ProgressView {
  kind: 'progress';
  valueNow: number;
  valueMin: number;
  valueMax: number;
  /** How much of the track is filled, as a percentage, never above 100. */
  fillWidth: number;
  actualText: string;
  targetText: string;
  /** The share of the target reached, `round(actual ÷ target × 100)`, as text. */
  percentText: string;
  nameKey: string;
  nameValues: Record<string, string>;
}

/** What a meter shows for its goal. */
export type MeterView = MarkerView | BandView | ProgressView;

/** Where a band goal's actual value sits against its target band. */
export type BandStatus = 'on' | 'below' | 'above';
