import { Component, input } from '@angular/core';

/** Placeholder page for a feature route whose Ticket hasn't been built yet. */
@Component({
  selector: 'app-not-built',
  template: `
    <h1>Not built yet</h1>
    <p>{{ feature() }}</p>
  `,
})
export class NotBuilt {
  /** The feature's name, bound from the route's `data.feature`. */
  readonly feature = input('');
}
