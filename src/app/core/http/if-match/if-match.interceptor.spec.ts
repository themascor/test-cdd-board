import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { RESOURCE_VERSION } from './if-match.tokens';
import { ifMatchInterceptor } from './if-match.interceptor';

describe('ifMatchInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  const withVersion = (version: number): { context: HttpContext } => ({
    context: new HttpContext().set(RESOURCE_VERSION, version),
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([ifMatchInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  it('AC-DATA-07 a PUT sends If-Match with the version the caller set', () => {
    http.put('/api/policies/7', {}, withVersion(4)).subscribe();

    expect(controller.expectOne('/api/policies/7').request.headers.get('If-Match')).toBe('4');
  });

  it('AC-DATA-07 a PATCH sends If-Match with the version the caller set', () => {
    http.patch('/api/recommendations/2', {}, withVersion(1)).subscribe();

    expect(controller.expectOne('/api/recommendations/2').request.headers.get('If-Match')).toBe(
      '1',
    );
  });

  it('AC-DATA-07 a DELETE sends If-Match with the version the caller set', () => {
    http.delete('/api/messages/9', withVersion(12)).subscribe();

    expect(controller.expectOne('/api/messages/9').request.headers.get('If-Match')).toBe('12');
  });

  it('AC-DATA-07 a version of 0 is still sent', () => {
    http.put('/api/policies/7', {}, withVersion(0)).subscribe();

    expect(controller.expectOne('/api/policies/7').request.headers.get('If-Match')).toBe('0');
  });

  it('AC-DATA-07 a GET and a POST send no If-Match', () => {
    http.get('/api/policies/7', withVersion(4)).subscribe();
    http.post('/api/policies', {}, withVersion(4)).subscribe();

    expect(controller.expectOne('/api/policies/7').request.headers.has('If-Match')).toBe(false);
    expect(controller.expectOne('/api/policies').request.headers.has('If-Match')).toBe(false);
  });

  it('AC-DATA-07 a write the caller gave no version sends no If-Match', () => {
    http.put('/api/policies/7', {}).subscribe();

    expect(controller.expectOne('/api/policies/7').request.headers.has('If-Match')).toBe(false);
  });

  it('AC-DATA-07 AD-12 a write outside /api sends no If-Match', () => {
    http.put('/elsewhere/7', {}, withVersion(4)).subscribe();

    expect(controller.expectOne('/elsewhere/7').request.headers.has('If-Match')).toBe(false);
  });
});
