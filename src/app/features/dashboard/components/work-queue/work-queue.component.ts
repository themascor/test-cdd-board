import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The Dashboard's Work Queue card: the title, the tabs and the table of the selected tab
 * (AC-DASH-01, AC-DASH-02, AC-A11Y-07).
 */
@Component({
  selector: 'app-work-queue',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkQueue {}
