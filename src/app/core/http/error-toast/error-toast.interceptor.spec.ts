import {
  HttpClient,
  HttpContext,
  type HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';

import { provideTestTranslations } from '../../../../testing';
import { ToastService } from '../../../shared/components/toast/toast.service';
import { errorToastInterceptor } from './error-toast.interceptor';
import { SKIP_ERROR_TOAST } from './error-toast.tokens';

describe('errorToastInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let toasts: ToastService;
  let translate: TranslateService;
  let caught: HttpErrorResponse | undefined;

  function send(url: string, context?: HttpContext): void {
    caught = undefined;
    http.get(url, { context }).subscribe({
      error: (error: HttpErrorResponse) => (caught = error),
    });
  }

  function fail(url: string, status: number): void {
    const request = controller.expectOne(url);
    if (status === 0) {
      request.error(new ProgressEvent('error'));
    } else {
      request.flush('failed', { status, statusText: 'failed' });
    }
  }

  /** The English text of the toasts on screen. */
  function shownText(): string[] {
    return toasts.toasts().map((toast) => String(translate.instant(toast.messageKey)));
  }

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideTestTranslations(),
        provideHttpClient(withInterceptors([errorToastInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    toasts = TestBed.inject(ToastService);
    translate = TestBed.inject(TranslateService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    [0, "Can't reach the server. Check your connection."],
    [404, "We couldn't find that."],
    [409, 'This item was changed elsewhere. Reload to see the latest.'],
    [412, 'This item was changed elsewhere. Reload to see the latest.'],
    [500, 'Something went wrong. Try again.'],
    [503, 'Something went wrong. Try again.'],
    [599, 'Something went wrong. Try again.'],
    [400, 'The request failed.'],
    [401, 'The request failed.'],
    [403, 'The request failed.'],
    [408, 'The request failed.'],
    [429, 'The request failed.'],
  ])('AC-DATA-05 status %s shows the error toast "%s"', (status, text) => {
    send('/api/accounts', undefined);

    fail('/api/accounts', status);

    expect(shownText()).toEqual([text]);
    expect(toasts.toasts()[0]?.kind).toBe('error');
  });

  it('AC-DATA-05 shows one toast per failed request and still fails the caller', () => {
    send('/api/accounts', undefined);

    fail('/api/accounts', 500);

    expect(toasts.toasts()).toHaveLength(1);
    expect(caught?.status).toBe(500);
  });

  it('AC-DATA-05 a request that opted out with SKIP_ERROR_TOAST shows no toast but still fails', () => {
    send('/api/accounts/9', new HttpContext().set(SKIP_ERROR_TOAST, true));

    fail('/api/accounts/9', 404);

    expect(toasts.toasts()).toHaveLength(0);
    expect(caught?.status).toBe(404);
  });

  it('AC-DATA-05 a request that succeeds shows no toast', () => {
    send('/api/accounts', undefined);

    controller.expectOne('/api/accounts').flush([]);

    expect(toasts.toasts()).toHaveLength(0);
  });

  it('AC-DATA-05 AD-12 a failing request outside /api shows no toast', () => {
    send('/assets/i18n/en.json', undefined);

    fail('/assets/i18n/en.json', 500);

    expect(toasts.toasts()).toHaveLength(0);
  });
});
