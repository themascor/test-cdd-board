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
  targetPosition: number;
  actualText: string;
  targetText: string;
  deltaText: string;
  statusKey: string;
  nameKey: string;
  tone: MeterTone;
}

/** What a meter shows for its goal. */
export type MeterView = MarkerView;
