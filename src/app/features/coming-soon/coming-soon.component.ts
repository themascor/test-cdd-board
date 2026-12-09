import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The page of a nav section the Brief doesn't design (DEC-05): it names the section. */
@Component({
  selector: 'app-coming-soon',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComingSoonComponent {
  /** The section's key, bound from the route's `data.section`. */
  readonly section = input('');
}
