import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { Policy } from '../../../../api/generated';
import type { PolicyFormValue } from '../../models/policy-form.model';

/**
 * The policy form (AC-POL-04 to AC-POL-06): an optional `policy` to edit, `saved` with the form's
 * value on Save and `cancelled` on Cancel. The dialog and the save come in T-30 and T-31.
 */
@Component({
  selector: 'app-policy-form',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PolicyFormComponent {
  /** The policy to edit; `null` for a new one. */
  readonly policy = input<Policy | null>(null);
  /** Emits the form's value when Save is pressed on a valid form. */
  readonly saved = output<PolicyFormValue>();
  /** Emits when Cancel is pressed. */
  readonly cancelled = output();
}
