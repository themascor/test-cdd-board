import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The Account page's Needs Attention panel: the account's attention items from the Mock API. */
@Component({
  selector: 'app-needs-attention',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NeedsAttention {}
