import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** Placeholder page for a feature route whose Ticket hasn't been built yet. */
@Component({
  selector: 'app-not-built',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>{{ 'common.notBuilt.title' | translate }}</h1>
    <p>{{ feature() }}</p>
  `,
})
export class NotBuilt {
  /** The feature's name, bound from the route's `data.feature`. */
  readonly feature = input('');
}
