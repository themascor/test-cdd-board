import type { BarDatum } from '../../../../shared/components/bar-chart/models/bar-chart.model';
import type { LinePoint } from '../../../../shared/components/line-chart/models/line-chart.model';
import type { Winnability } from '../../../../api/generated';
import { MONTH_NAME, PERCENT } from './winnability-summary.constants';

/** The short English name of a `YYYY-MM` month: `2026-10` is `Oct`. */
function monthName(month: string): string {
  return MONTH_NAME.format(new Date(`${month}-01T00:00:00Z`));
}

/**
 * The Historical trend's points: one per month, labelled with the month's name, except the most
 * recent month, which is labelled `nowLabel`.
 */
export function buildTrendPoints(
  means: readonly { month: string; mean: number }[],
  nowLabel: string,
): LinePoint[] {
  return means.map(({ month, mean }, index) => ({
    id: month,
    label: index === means.length - 1 ? nowLabel : monthName(month),
    value: mean,
    valueText: PERCENT.transform(mean),
  }));
}

/** The Position bars: your score first, in the main text colour, then the market and the top competitor. */
export function buildPositionBars(
  position: Winnability['position'],
  labels: { yourScore: string; marketAvg: string; topCompetitor: string },
): BarDatum[] {
  return [
    {
      id: 'your-score',
      label: labels.yourScore,
      value: position.yourScore,
      valueText: PERCENT.transform(position.yourScore),
      highlighted: true,
    },
    {
      id: 'market-avg',
      label: labels.marketAvg,
      value: position.marketAvg,
      valueText: PERCENT.transform(position.marketAvg),
    },
    {
      id: 'top-competitor',
      label: labels.topCompetitor,
      value: position.topCompetitor,
      valueText: PERCENT.transform(position.topCompetitor),
    },
  ];
}
