import { HttpContext } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, linkedSignal, type Signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { RecommendationsService, type Recommendation } from '../../../api/generated';
import { SKIP_ERROR_TOAST } from '../../../core/http/error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from '../../../core/http/if-match/if-match.tokens';
import { ToastService } from '../../../shared/components/toast/toast.service';
import { AccountStore } from './account.store';

/** The translation key of the toast shown when Apply fails and the item is put back. */
const APPLY_FAILED_TOAST_KEY = 'account.recommendations.applyFailed';

/**
 * The account's AI-powered recommendations and their Apply, which updates the item at once and
 * puts it back when the request fails (AC-ACCT-14). Provided by the Recommendations section
 * (AD-06).
 */
@Injectable()
export class RecommendationsStore {
  private readonly account = inject(AccountStore).account;
  private readonly api = inject(RecommendationsService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly resource = rxResource({
    params: () => this.account().id,
    stream: ({ params: accountId }) => this.api.listRecommendations(accountId),
  });

  // Writable so Apply can change an item before the server answers; a reload replaces it.
  private readonly current = linkedSignal<readonly Recommendation[]>(() =>
    this.resource.hasValue() ? this.resource.value() : [],
  );

  /** `GET /recommendations?accountId=`, with an applied item shown as applied. */
  readonly items: Signal<readonly Recommendation[]> = this.current.asReadonly();

  /** Whether the recommendations are loading. */
  readonly loading: Signal<boolean> = computed(() => this.resource.isLoading());

  /** Whether the recommendations failed to load. */
  readonly failed: Signal<boolean> = computed(() => this.resource.status() === 'error');

  /** Loads the recommendations again. */
  reload(): void {
    this.resource.reload();
  }

  /**
   * Shows the recommendation as applied now and sends the change with the version it was read at.
   * The server's answer replaces the item; a failure puts the item back and shows an error toast.
   * An item that is already applied, or unknown, is left alone.
   */
  apply(id: number): void {
    const before = this.current().find((item) => item.id === id);
    if (!before || before.status === 'applied') {
      return;
    }
    this.replace({ ...before, status: 'applied' });
    this.api
      .patchRecommendation(id, { status: 'applied' }, 'body', {
        context: new HttpContext()
          .set(SKIP_ERROR_TOAST, true)
          .set(RESOURCE_VERSION, before.version),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.replace(saved);
        },
        error: () => {
          this.replace(before);
          this.toasts.show(APPLY_FAILED_TOAST_KEY, 'error');
        },
      });
  }

  private replace(next: Recommendation): void {
    this.current.update((items) => items.map((item) => (item.id === next.id ? next : item)));
  }
}
