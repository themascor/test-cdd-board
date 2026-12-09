import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { RoleStore } from '../../auth/role.store';
import { isApiUrl } from '../api-url.utils';
import { MOCK_TOKEN_PREFIX } from './authorization.constants';

/** Sends `Authorization: Bearer mock-token-<role>` on every `/api` request. */
export const authorizationInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isApiUrl(request.url)) {
    return next(request);
  }
  const role = inject(RoleStore).role();
  return next(
    request.clone({ setHeaders: { Authorization: `Bearer ${MOCK_TOKEN_PREFIX}${role}` } }),
  );
};
