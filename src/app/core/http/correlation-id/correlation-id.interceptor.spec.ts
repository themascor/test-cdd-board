import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { correlationIdInterceptor } from './correlation-id.interceptor';

describe('correlationIdInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([correlationIdInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('AC-DATA-06 sends X-Correlation-ID with the UUID that crypto.randomUUID returns', () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue('11111111-2222-3333-4444-555555555555');

    http.get('/api/accounts').subscribe();

    const request = controller.expectOne('/api/accounts');
    expect(request.request.headers.get('X-Correlation-ID')).toBe(
      '11111111-2222-3333-4444-555555555555',
    );
  });

  it('AC-DATA-06 gives each logical request its own ID', () => {
    http.get('/api/accounts').subscribe();
    http.get('/api/policies').subscribe();

    const first = controller.expectOne('/api/accounts').request.headers.get('X-Correlation-ID');
    const second = controller.expectOne('/api/policies').request.headers.get('X-Correlation-ID');
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(second).toMatch(/^[0-9a-f-]{36}$/);
    expect(first).not.toBe(second);
  });

  it('AD-12 leaves a request outside /api alone', () => {
    http.get('/assets/i18n/en.json').subscribe();

    const request = controller.expectOne('/assets/i18n/en.json');
    expect(request.request.headers.has('X-Correlation-ID')).toBe(false);
  });
});
