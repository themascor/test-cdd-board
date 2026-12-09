import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ROLE_STORAGE } from '../../auth/auth.tokens';
import { RoleStore } from '../../auth/role.store';
import { authorizationInterceptor } from './authorization.interceptor';

describe('authorizationInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: ROLE_STORAGE, useValue: { getItem: () => null, setItem: () => undefined } },
        provideHttpClient(withInterceptors([authorizationInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  it('AC-DATA-04 sends Bearer mock-token-underwriter by default', () => {
    http.get('/api/accounts').subscribe();

    const request = controller.expectOne('/api/accounts');
    expect(request.request.headers.get('Authorization')).toBe('Bearer mock-token-underwriter');
  });

  it('AC-DATA-04 sends Bearer mock-token-viewer once the role is viewer', () => {
    TestBed.inject(RoleStore).setRole('viewer');

    http.get('/api/accounts').subscribe();

    const request = controller.expectOne('/api/accounts');
    expect(request.request.headers.get('Authorization')).toBe('Bearer mock-token-viewer');
  });

  it('AC-DATA-04 reads the role again on every request', () => {
    const store = TestBed.inject(RoleStore);
    http.get('/api/accounts').subscribe();
    store.setRole('viewer');
    http.get('/api/policies').subscribe();

    expect(controller.expectOne('/api/accounts').request.headers.get('Authorization')).toBe(
      'Bearer mock-token-underwriter',
    );
    expect(controller.expectOne('/api/policies').request.headers.get('Authorization')).toBe(
      'Bearer mock-token-viewer',
    );
  });

  it('AC-DATA-04 AD-12 leaves a request outside /api without the token', () => {
    http.get('/assets/i18n/en.json').subscribe();

    const request = controller.expectOne('/assets/i18n/en.json');
    expect(request.request.headers.has('Authorization')).toBe(false);
  });
});
