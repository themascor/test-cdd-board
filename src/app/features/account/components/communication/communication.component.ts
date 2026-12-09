import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { ListToolbar } from '../../../../shared/components/list-toolbar/list-toolbar.component';
import { SelectComponent } from '../../../../shared/components/select/select.component';
import type { SelectOption } from '../../../../shared/components/select/select.model';
import { MessagesStore } from '../../state/messages.store';
import { MessageCard } from '../message-card/message-card.component';
import {
  CARDS_AREA_HEIGHT_PX,
  GROUP_OPTIONS,
  NO_LABELS,
  STATUS_CHOICES,
  groupHeadingKey,
  labelsOf,
} from './communication.constants';
import { GROUPINGS } from './models/messages.model';

/**
 * The Account page's Communication section: the shared list toolbar over the account's messages
 * as cards (AC-ACCT-15). Search and the status filter go to the store, which refetches; the Group
 * menu arranges the loaded messages by status (AC-ACCT-16).
 */
@Component({
  selector: 'app-communication',
  imports: [
    DataStateComponent,
    FormsModule,
    ListToolbar,
    MessageCard,
    SelectComponent,
    TranslatePipe,
  ],
  templateUrl: './communication.component.html',
  providers: [MessagesStore],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Communication {
  protected readonly store = inject(MessagesStore);
  protected readonly cardsAreaHeight = CARDS_AREA_HEIGHT_PX;
  protected readonly groupOptions = GROUP_OPTIONS;
  protected readonly groupHeadingKey = groupHeadingKey;

  /** The Status select's labels by translation key, which follow the active language. */
  private readonly labels = toSignal(labelsOf(inject(TranslateService)), {
    initialValue: NO_LABELS,
  });

  protected readonly statusOptions = computed<
    readonly SelectOption<(typeof STATUS_CHOICES)[number]['value']>[]
  >(() =>
    STATUS_CHOICES.map((choice) => ({
      value: choice.value,
      label: this.labels()[choice.labelKey] ?? '',
    })),
  );

  /** Until the first response has arrived there are no cards to keep on screen: a skeleton shows. */
  protected readonly firstLoad = computed(() => this.store.loading() && !this.store.hasLoaded());
  protected readonly empty = computed(
    () => this.store.hasLoaded() && this.store.messages().length === 0,
  );

  protected onGroup(id: string): void {
    // The Group menu's ids are the groupings the toolbar was given.
    const grouping = GROUPINGS.find((candidate) => candidate === id);
    if (grouping) this.store.setGrouping(grouping);
  }
}
