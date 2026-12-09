import { Injectable, computed, type Signal } from '@angular/core';

import type { Winnability } from '../../../api/generated';

/**
 * The account's winnability and its score history, for the Winnability panel (AD-06). Provided by
 * Account Details; the summary reads it now and the factors and recommendations read it too.
 */
@Injectable()
export class WinnabilityStore {
  /** `GET /winnability/:accountId`; undefined until it loads. */
  readonly winnability: Signal<Winnability | undefined> = computed(() => {
    throw new Error('not implemented');
  });

  /** The mean of each month's scores, oldest month first. */
  readonly monthlyMeans: Signal<readonly { month: string; mean: number }[]> = computed(() => {
    throw new Error('not implemented');
  });

  /** Whether the winnability or the scores are loading. */
  readonly loading: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });

  /** Whether the winnability or the scores failed to load. */
  readonly failed: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });

  /** Loads both again. */
  reload(): void {
    throw new Error('not implemented');
  }
}
