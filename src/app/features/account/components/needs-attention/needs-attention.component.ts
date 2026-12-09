import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';

import { AttentionItemsService } from '../../../../api/generated';
import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { AccountStore } from '../../state/account.store';
import { NOT_AVAILABLE_TOAST_KEY, PANEL_HEIGHT_PX } from './needs-attention.constants';

/**
 * The Account page's Needs Attention panel: the account's items from `GET /attentionItems`, each
 * with a title, a detail line and a link. No link has a screen to open, so each shows the info
 * toast (DEC-05).
 */
@Component({
  selector: 'app-needs-attention',
  imports: [DataStateComponent, IconComponent, TranslatePipe],
  templateUrl: './needs-attention.component.html',
  host: { class: 'block mt-[7px] xl:mx-[7px]' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NeedsAttention {
  private readonly api = inject(AttentionItemsService);
  private readonly store = inject(AccountStore);
  private readonly toasts = inject(ToastService);

  private readonly itemsResource = rxResource({
    params: () => this.store.account().id,
    stream: ({ params: accountId }) => this.api.listAttentionItems(accountId),
  });

  protected readonly panelHeight = PANEL_HEIGHT_PX;

  protected readonly loading = this.itemsResource.isLoading;
  protected readonly failed = computed(() => this.itemsResource.status() === 'error');
  protected readonly items = computed(() =>
    this.itemsResource.hasValue() ? this.itemsResource.value() : [],
  );
  protected readonly empty = computed(
    () => this.itemsResource.hasValue() && this.items().length === 0,
  );

  /** Fetches the items again after a failure. */
  protected retry(): void {
    this.itemsResource.reload();
  }

  /** Tells the person that an item's link goes nowhere in this demo. */
  protected notAvailable(): void {
    this.toasts.show(NOT_AVAILABLE_TOAST_KEY, 'info');
  }
}
