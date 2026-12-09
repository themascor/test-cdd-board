import {
  HttpClient,
  type HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { RETRY_DELAYS } from './retry.tokens';
import { retryInterceptor } from './retry.interceptor';

describe('retryInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let outcome: { value?: unknown; error?: HttpErrorResponse };

  function configure(baseDelayMs: number, maxDelayMs: number): void {
    TestBed.configureTestingModule({
      providers: [
        { provide: RETRY_DELAYS, useValue: { baseDelayMs, maxDelayMs } },
        provideHttpClient(withInterceptors([retryInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  }

  function send(method: 'GET' | 'POST' | 'PUT', url: string): void {
    outcome = {};
    const request =
      method === 'GET' ? http.get(url) : method === 'POST' ? http.post(url, {}) : http.put(url, {});
    request.subscribe({
      next: (value) => (outcome.value = value),
      error: (error: HttpErrorResponse) => (outcome.error = error),
    });
  }

  /** Fails the one request waiting at `url`: status 0 is a network error, the rest an HTTP status. */
  function fail(url: string, status: number): void {
    const request = controller.expectOne(url);
    if (status === 0) {
      request.error(new ProgressEvent('error'));
    } else {
      request.flush('failed', { status, statusText: 'failed' });
    }
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('with no delay', () => {
    beforeEach(() => {
      configure(0, 0);
    });

    it.each([0, 408, 429, 500, 502, 503])(
      'AC-DATA-08 a GET that fails with status %s is sent again',
      (status) => {
        send('GET', '/api/accounts');

        fail('/api/accounts', status);
        vi.advanceTimersByTime(0);

        controller.expectOne('/api/accounts');
      },
    );

    it.each([400, 401, 403, 404, 409, 412])(
      'AC-DATA-08 a GET that fails with status %s is never sent again',
      (status) => {
        send('GET', '/api/accounts');

        fail('/api/accounts', status);
        vi.advanceTimersByTime(10_000);

        controller.expectNone('/api/accounts');
        expect(outcome.error?.status).toBe(status);
      },
    );

    it('AC-DATA-08 a POST that fails with 500 is never sent again', () => {
      send('POST', '/api/policies');

      fail('/api/policies', 500);
      vi.advanceTimersByTime(10_000);

      controller.expectNone('/api/policies');
      expect(outcome.error?.status).toBe(500);
    });

    it('AC-DATA-08 a PUT that fails with 503 is sent again', () => {
      send('PUT', '/api/policies/1');

      fail('/api/policies/1', 503);
      vi.advanceTimersByTime(0);

      controller.expectOne('/api/policies/1');
    });

    it('AC-DATA-08 a request is retried at most 3 times, then its error reaches the caller', () => {
      send('GET', '/api/accounts');

      for (let attempt = 0; attempt < 3; attempt++) {
        fail('/api/accounts', 500);
        vi.advanceTimersByTime(0);
      }
      expect(outcome.error).toBeUndefined();

      fail('/api/accounts', 500);
      vi.advanceTimersByTime(10_000);

      controller.expectNone('/api/accounts');
      expect(outcome.error?.status).toBe(500);
    });

    it('AC-DATA-08 a retry that succeeds gives the caller the answer', () => {
      send('GET', '/api/accounts');

      fail('/api/accounts', 0);
      vi.advanceTimersByTime(0);
      controller.expectOne('/api/accounts').flush({ id: 1 });

      expect(outcome).toEqual({ value: { id: 1 } });
    });

    it('AC-DATA-08 AD-12 a failing request outside /api is not retried', () => {
      send('GET', '/assets/i18n/en.json');

      fail('/assets/i18n/en.json', 500);
      vi.advanceTimersByTime(10_000);

      controller.expectNone('/assets/i18n/en.json');
    });
  });

  describe('with a delay', () => {
    beforeEach(() => {
      configure(100, 250);
      vi.spyOn(Math, 'random').mockReturnValue(0.5);
    });

    it('AC-DATA-08 waits min(max, base × 2^attempt) × Math.random() before each retry', () => {
      send('GET', '/api/accounts');

      // attempt 0: min(250, 100) × 0.5 = 50 ms
      fail('/api/accounts', 500);
      vi.advanceTimersByTime(49);
      controller.expectNone('/api/accounts');
      vi.advanceTimersByTime(1);

      // attempt 1: min(250, 200) × 0.5 = 100 ms
      fail('/api/accounts', 500);
      vi.advanceTimersByTime(99);
      controller.expectNone('/api/accounts');
      vi.advanceTimersByTime(1);

      // attempt 2: min(250, 400) × 0.5 = 125 ms, the cap at work
      fail('/api/accounts', 500);
      vi.advanceTimersByTime(124);
      controller.expectNone('/api/accounts');
      vi.advanceTimersByTime(1);

      controller.expectOne('/api/accounts');
    });
  });
});
