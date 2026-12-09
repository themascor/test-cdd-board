import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * The paginator below a list: "Page X of Y" with Previous and Next buttons, each disabled where
 * there is no page to go to (AC-DASH-16, DEC-19). It shows the page it is given and emits the
 * page the person asks for.
 */
@Component({
  selector: 'app-paginator',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Paginator {
  /** The page shown, counted from 1. */
  readonly page = input.required<number>();
  /** The number of pages. */
  readonly pageCount = input.required<number>();

  /** Emits the page the Previous or Next button asks for. */
  readonly pageChange = output<number>();
}
