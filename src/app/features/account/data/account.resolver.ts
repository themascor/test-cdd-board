import type { RedirectCommand, ResolveFn } from '@angular/router';

import type { Account } from '../../../api/generated';

/** Loads the account of `/accounts/:id` before the page activates (AC-ACCT-01). */
export const accountResolver: ResolveFn<Account | RedirectCommand> = (_route, _state) => {
  throw new Error('not implemented');
};
