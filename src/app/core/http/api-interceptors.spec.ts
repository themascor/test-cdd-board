import {
  HttpClient,
  HttpContext,
  type HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { EnvironmentProviders, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ToastService } from '@shared/components/toast/toast.service';

import { APP_CONFIG as appConfig } from '../../app.config';
import { ROLE_STORAGE } from '../auth/auth.tokens';
import { API_INTERCEPTORS } from './api-interceptors';
import { SKIP_ERROR_TOAST } from './error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from './if-match/if-match.tokens';
import { RETRY_DELAYS } from './retry/retry.tokens';

describe('the interceptors together', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let toasts: ToastService;

  function configure(extra: (Provider | EnvironmentProviders)[]): void {
    TestBed.configureTestingModule({
      providers: [
        { provide: ROLE_STORAGE, useValue: { getItem: () => null, setItem: () => undefined } },
        { provide: RETRY_DELAYS, useValue: { baseDelayMs: 0, maxDelayMs: 0 } },
        ...extra,
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    toasts = TestBed.inject(ToastService);
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('as the list of the app', () => {
    beforeEach(() => {
      configure([provideHttpClient(withInterceptors([...API_INTERCEPTORS]))]);
    });

    it('AD-12 AC-DATA-06 every try of a retried request carries the same correlation ID', () => {
      http.get('/api/accounts').subscribe({ error: () => undefined });
      const ids: (string | null)[] = [];

      for (let attempt = 0; attempt < 4; attempt++) {
        const request = controller.expectOne('/api/accounts');
        ids.push(request.request.headers.get('X-Correlation-ID'));
        request.flush('failed', { status: 500, statusText: 'failed' });
        vi.advanceTimersByTime(0);
      }

      expect(ids[0]).toMatch(/^[0-9a-f-]{36}$/);
      expect(new Set(ids).size).toBe(1);
    });

    it('AD-12 AC-DATA-05 AC-DATA-08 the error toast shows once, after the last try', () => {
      let caught: HttpErrorResponse | undefined;
      http
        .get('/api/accounts')
        .subscribe({ error: (error: HttpErrorResponse) => (caught = error) });

      for (let attempt = 0; attempt < 3; attempt++) {
        controller
          .expectOne('/api/accounts')
          .flush('failed', { status: 500, statusText: 'failed' });
        vi.advanceTimersByTime(0);
        expect(toasts.toasts()).toHaveLength(0);
      }
      controller.expectOne('/api/accounts').flush('failed', { status: 500, statusText: 'failed' });

      expect(toasts.toasts().map((toast) => toast.messageKey)).toEqual(['errors.server']);
      expect(caught?.status).toBe(500);
    });

    it('AD-12 AC-DATA-05 a retry that succeeds shows no toast', () => {
      http.get('/api/accounts').subscribe();

      controller.expectOne('/api/accounts').flush('failed', { status: 503, statusText: 'failed' });
      vi.advanceTimersByTime(0);
      controller.expectOne('/api/accounts').flush([]);

      expect(toasts.toasts()).toHaveLength(0);
    });

    it('AD-12 AC-DATA-04 AC-DATA-06 AC-DATA-07 a PUT carries all three headers', () => {
      http
        .put('/api/policies/3', {}, { context: new HttpContext().set(RESOURCE_VERSION, 6) })
        .subscribe();

      const { headers } = controller.expectOne('/api/policies/3').request;
      expect(headers.get('Authorization')).toBe('Bearer mock-token-underwriter');
      expect(headers.get('If-Match')).toBe('6');
      expect(headers.get('X-Correlation-ID')).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('AD-12 AC-DATA-05 SKIP_ERROR_TOAST keeps the toast away through the whole chain', () => {
      http
        .get('/api/accounts/9', { context: new HttpContext().set(SKIP_ERROR_TOAST, true) })
        .subscribe({ error: () => undefined });

      controller.expectOne('/api/accounts/9').flush('gone', { status: 404, statusText: 'gone' });

      expect(toasts.toasts()).toHaveLength(0);
    });
  });

  describe('as registered by appConfig', () => {
    it('AD-12 AC-DATA-04 AC-DATA-06 a request through the app HttpClient passes the interceptors', () => {
      configure(appConfig.providers);

      http.get('/api/session').subscribe();

      const { headers } = controller.expectOne('/api/session').request;
      expect(headers.get('Authorization')).toBe('Bearer mock-token-underwriter');
      expect(headers.get('X-Correlation-ID')).toMatch(/^[0-9a-f-]{36}$/);
    });
  });
});
