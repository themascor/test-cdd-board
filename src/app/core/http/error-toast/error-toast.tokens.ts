import { HttpContextToken } from '@angular/common/http';

/**
 * Set to `true` on a request that shows its own error, so the error toast stays away: the account
 * resolver, the policy form's 412 and the optimistic writes (AD-12).
 */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);
