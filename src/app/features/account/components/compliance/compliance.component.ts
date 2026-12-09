import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The Account page's Compliance & Documentation checklist, from the account's `compliance`. */
@Component({
  selector: 'app-compliance',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Compliance {}
