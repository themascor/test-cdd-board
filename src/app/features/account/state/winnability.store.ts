import { Injectable, computed, inject, type Signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import {
  WinnabilityScoresService,
  WinnabilityService,
  type Winnability,
} from '../../../api/generated';
import { AccountStore } from './account.store';

/** The length of the `YYYY-MM` prefix of an ISO date: the month a score belongs to. */
const MONTH_LENGTH = 7;

/**
 * The account's winnability and its score history, for the Winnability panel (AD-06). Provided by
 * Account Details; the summary reads it now and the factors and recommendations read it too.
 */
@Injectable()
export class WinnabilityStore {
  private readonly account = inject(AccountStore).account;
  private readonly winnabilityApi = inject(WinnabilityService);
  private readonly scoresApi = inject(WinnabilityScoresService);

  private readonly winnabilityResource = rxResource({
    params: () => this.account().id,
    stream: ({ params: accountId }) => this.winnabilityApi.getWinnability(accountId),
  });

  private readonly scoresResource = rxResource({
    params: () => this.account().id,
    stream: ({ params: accountId }) => this.scoresApi.listWinnabilityScores(accountId),
  });

  /** `GET /winnability/:accountId`; undefined until it loads. */
  readonly winnability: Signal<Winnability | undefined> = computed(() =>
    this.winnabilityResource.hasValue() ? this.winnabilityResource.value() : undefined,
  );

  /** The mean of each month's scores, oldest month first. */
  readonly monthlyMeans: Signal<readonly { month: string; mean: number }[]> = computed(() => {
    if (!this.scoresResource.hasValue()) {
      return [];
    }
    const byMonth = new Map<string, number[]>();
    for (const { date, score } of this.scoresResource.value()) {
      const month = date.slice(0, MONTH_LENGTH);
      byMonth.set(month, [...(byMonth.get(month) ?? []), score]);
    }
    return [...byMonth]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, scores]) => ({
        month,
        mean: scores.reduce((sum, value) => sum + value, 0) / scores.length,
      }));
  });

  /** Whether the winnability or the scores are loading. */
  readonly loading: Signal<boolean> = computed(
    () => this.winnabilityResource.isLoading() || this.scoresResource.isLoading(),
  );

  /** Whether the winnability or the scores failed to load. */
  readonly failed: Signal<boolean> = computed(
    () => this.winnabilityResource.status() === 'error' || this.scoresResource.status() === 'error',
  );

  /** Whether the winnability, which the factors need without the scores, is loading. */
  readonly winnabilityLoading: Signal<boolean> = computed(() =>
    this.winnabilityResource.isLoading(),
  );

  /** Whether the winnability failed to load. */
  readonly winnabilityFailed: Signal<boolean> = computed(
    () => this.winnabilityResource.status() === 'error',
  );

  /** Loads the winnability again. */
  reloadWinnability(): void {
    this.winnabilityResource.reload();
  }

  /** Loads both again. */
  reload(): void {
    this.winnabilityResource.reload();
    this.scoresResource.reload();
  }
}
