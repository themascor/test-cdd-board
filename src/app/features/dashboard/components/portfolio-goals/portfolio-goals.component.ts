import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The Dashboard's Portfolio goals card: four goal indicators from `GET /portfolioGoals`. */
@Component({
  selector: 'app-portfolio-goals',
  templateUrl: './portfolio-goals.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PortfolioGoals {}
