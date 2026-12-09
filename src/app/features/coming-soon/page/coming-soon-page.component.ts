import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * The page of a nav section the Brief doesn't design (DEC-05): the section's name as the page's
 * `h1` (AC-A11Y-01), over a note that it is coming soon. The names are under `comingSoon.sections`.
 */
@Component({
  selector: 'app-coming-soon',
  imports: [TranslatePipe],
  templateUrl: './coming-soon-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComingSoonComponent {
  /** The section's key, bound from the route's `data.section`. */
  readonly section = input('');
}
