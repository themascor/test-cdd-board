import { ChangeDetectionStrategy, Component } from '@angular/core';

import { MessagesStore } from '../../state/messages.store';

/**
 * The Account page's Communication section: a toolbar over the account's messages as cards
 * (AC-ACCT-15, AC-ACCT-16).
 */
@Component({
  selector: 'app-communication',
  template: '',
  providers: [MessagesStore],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Communication {}
