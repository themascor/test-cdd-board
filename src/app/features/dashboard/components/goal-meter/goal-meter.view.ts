import {
  DANGER_FROM,
  WARNING_FROM,
} from '../../../../shared/components/loss-ratio-pill/loss-ratio-pill.constants';
import { MARKER_SCALE_MAX, PERCENT } from './goal-meter.constants';
import { Goal, MarkerGoal } from './models/goal.model';
import { MeterView, MarkerView } from './models/meter-view.model';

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

/** Everything a meter shows for a goal, worked out from its numbers. */
export function buildMeterView(goal: Goal): MeterView {
  if (goal.kind === 'band') {
    throw new Error('not implemented');
  }
  return markerView(goal);
}
