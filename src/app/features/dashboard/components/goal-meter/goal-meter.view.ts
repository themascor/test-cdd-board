import {
  DANGER_FROM,
  WARNING_FROM,
} from '../../../../shared/components/loss-ratio-pill/loss-ratio-pill.constants';
import {
  BAND_RED_BELOW,
  BAND_SCALE_ABOVE,
  BAND_SCALE_BELOW,
  BAND_VALUE_MAX,
  MARKER_SCALE_MAX,
  MONEY,
  PERCENT,
  PLAIN_NUMBER,
} from './goal-meter.constants';
import { BandGoal, Goal, MarkerGoal, MeterTone, ProgressGoal } from './models/goal.model';
import { BandView, MarkerView, MeterView, ProgressView } from './models/meter-view.model';

/** Keeps `value` between `min` and `max`. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function markerView(goal: MarkerGoal): MarkerView {
  const delta = goal.actual - goal.target;
  const good = delta <= 0;
  const deltaText = `${delta > 0 ? '+' : ''}${PERCENT.transform(delta)}`;
  return {
    kind: 'marker',
    valueNow: clamp(goal.actual, 0, MARKER_SCALE_MAX),
    valueMin: 0,
    valueMax: MARKER_SCALE_MAX,
    segments: [
      { id: 'low', tone: 'success', width: WARNING_FROM },
      { id: 'mid', tone: 'warning', width: DANGER_FROM - WARNING_FROM },
      { id: 'high', tone: 'danger', width: MARKER_SCALE_MAX - DANGER_FROM },
    ],
    valuePosition: clamp(goal.actual, 0, MARKER_SCALE_MAX),
    targetPosition: clamp(goal.target, 0, MARKER_SCALE_MAX),
    actualText: PERCENT.transform(goal.actual),
    targetText: PERCENT.transform(goal.target),
    deltaText,
    statusKey: good
      ? 'dashboard.portfolioGoals.status.good'
      : 'dashboard.portfolioGoals.status.over',
    nameKey: good
      ? 'dashboard.portfolioGoals.name.markerGood'
      : 'dashboard.portfolioGoals.name.markerOver',
    nameValues: {
      actual: PERCENT.transform(goal.actual),
      target: PERCENT.transform(goal.target),
      delta: deltaText,
    },
    tone: good ? 'success' : 'danger',
  };
}

function bandView(goal: BandGoal): BandView {
  const { actual, targetMin, targetMax } = goal;
  const scaleMin = targetMin - BAND_SCALE_BELOW;
  const scaleMax = targetMax + BAND_SCALE_ABOVE;
  const span = scaleMax - scaleMin;
  const share = (from: number, to: number) => ((to - from) / span) * 100;
  const position = (value: number) => clamp(share(scaleMin, value), 0, 100);

  const status = actual < targetMin ? 'below' : actual > targetMax ? 'above' : 'on';
  const actualText = PERCENT.transform(actual);
  const targetMinText = PLAIN_NUMBER.format(targetMin);
  const targetMaxText = PERCENT.transform(targetMax);
  const targetText = `${targetMinText}-${targetMaxText}`;
  return {
    kind: 'band',
    valueNow: clamp(actual, 0, BAND_VALUE_MAX),
    valueMin: 0,
    valueMax: BAND_VALUE_MAX,
    segments: [
      { id: 'red', tone: 'danger', width: share(scaleMin, targetMin - BAND_RED_BELOW) },
      { id: 'amber-low', tone: 'warning', width: share(targetMin - BAND_RED_BELOW, targetMin) },
      { id: 'green', tone: 'success', width: share(targetMin, targetMax) },
      { id: 'amber-high', tone: 'warning', width: share(targetMax, scaleMax) },
    ],
    valuePosition: position(actual),
    targetPosition: (position(targetMin) + position(targetMax)) / 2,
    actualText,
    targetMinText,
    targetMaxText,
    targetText,
    statusKey: {
      on: 'dashboard.portfolioGoals.status.onTarget',
      below: 'dashboard.portfolioGoals.status.belowTarget',
      above: 'dashboard.portfolioGoals.status.aboveTarget',
    }[status],
    nameKey: {
      on: 'dashboard.portfolioGoals.name.bandOn',
      below: 'dashboard.portfolioGoals.name.bandBelow',
      above: 'dashboard.portfolioGoals.name.bandAbove',
    }[status],
    nameValues: { actual: actualText, target: targetText },
    tone: { on: 'success', below: 'danger', above: 'warning' }[status] as MeterTone,
  };
}

function progressView(goal: ProgressGoal): ProgressView {
  const percent = goal.target > 0 ? Math.round((goal.actual / goal.target) * 100) : 0;
  const actualText = MONEY.transform(goal.actual);
  const targetText = MONEY.transform(goal.target);
  const percentText = PERCENT.transform(percent);
  return {
    kind: 'progress',
    valueNow: goal.actual,
    valueMin: 0,
    valueMax: Math.max(goal.target, goal.actual),
    fillWidth: clamp(percent, 0, 100),
    actualText,
    targetText,
    percentText,
    nameKey: 'dashboard.portfolioGoals.name.progress',
    nameValues: { actual: actualText, target: targetText, percent: percentText },
  };
}

/** Everything a meter shows for a goal, worked out from its numbers. */
export function buildMeterView(goal: Goal): MeterView {
  switch (goal.kind) {
    case 'marker':
      return markerView(goal);
    case 'band':
      return bandView(goal);
    case 'progress':
      return progressView(goal);
  }
}
