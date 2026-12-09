import { API_URL_PATTERN } from './http.constants';

/** Whether a request URL is under `/api`, the only URLs the interceptors act on (AD-12). */
export function isApiUrl(url: string): boolean {
  return API_URL_PATTERN.test(url);
}
