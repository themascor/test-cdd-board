import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { RoleStore } from '../../auth/role.store';
import { isApiUrl } from '../api-url.utils';
import { MOCK_TOKEN_PREFIX } from './authorization.constants';

/** Sends `Authorization: Bearer mock-token-<role>` on every `/api` request (AC-DATA-04). */
export const authorizationInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiUrl(req.url)) {
    return next(req);
  }
  const role = inject(RoleStore).role();
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${MOCK_TOKEN_PREFIX}${role}` } }));
};
