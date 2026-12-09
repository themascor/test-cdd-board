import { Injectable, signal, type Signal } from '@angular/core';

import type { Recommendation } from '../../../api/generated';

/**
 * The account's AI-powered recommendations and their Apply, which updates the item at once and
 * puts it back when the request fails (AC-ACCT-14).
 */
@Injectable()
export class RecommendationsStore {
  /** `GET /recommendations?accountId=`, with an applied item shown as applied. */
  readonly items: Signal<readonly Recommendation[]> = signal<readonly Recommendation[]>([]);

  /** Whether the recommendations are loading. */
  readonly loading: Signal<boolean> = signal(false);

  /** Whether the recommendations failed to load. */
  readonly failed: Signal<boolean> = signal(false);

  /** Loads the recommendations again. */
  reload(): void {
    throw new Error('not implemented');
  }

  /** Shows the recommendation as applied now, sends the change, and reverts it on failure. */
  apply(_id: number): void {
    throw new Error('not implemented');
  }
}
