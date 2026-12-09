import { HttpContextToken } from '@angular/common/http';

/** The version of the resource a write changes; the `If-Match` interceptor sends it (AD-12). */
export const RESOURCE_VERSION = new HttpContextToken<number | undefined>(() => undefined);
