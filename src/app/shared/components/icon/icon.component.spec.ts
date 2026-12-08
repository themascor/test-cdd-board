import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { IconComponent } from './icon.component';

const ICON = (path: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="${path}" fill="none" stroke="currentColor"/></svg>`;

describe('IconComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function render(name: string) {
    const fixture = TestBed.createComponent(IconComponent);
    fixture.componentRef.setInput('name', name);
    fixture.detectChanges();
    return fixture;
  }

  it('AC-ARCH-05 AC-A11Y-03 inlines the named file as a decorative svg that inherits currentColor', async () => {
    const fixture = render('nav-accounts');
    http.expectOne('/assets/icons/nav-accounts.svg').flush(ICON('M1 1L2 2'));
    await fixture.whenStable();

    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
    expect(svg?.querySelector('path')?.getAttribute('stroke')).toBe('currentColor');
  });

  it('AC-ARCH-05 loads each icon file once per name, however many icons show it', async () => {
    const first = render('search');
    http.expectOne('/assets/icons/search.svg').flush(ICON('M3 3L4 4'));
    await first.whenStable();

    const second = render('search');
    await second.whenStable();

    http.expectNone('/assets/icons/search.svg');
    expect((second.nativeElement as HTMLElement).querySelector('svg')).not.toBeNull();
  });

  it('AC-ARCH-05 shows the other file when the name changes', async () => {
    const fixture = render('arrow-left');
    http.expectOne('/assets/icons/arrow-left.svg').flush(ICON('M5 5L6 6'));
    await fixture.whenStable();

    fixture.componentRef.setInput('name', 'arrow-right');
    fixture.detectChanges();
    http.expectOne('/assets/icons/arrow-right.svg').flush(ICON('M7 7L8 8'));
    await fixture.whenStable();

    const path = (fixture.nativeElement as HTMLElement).querySelector('path');
    expect(path?.getAttribute('d')).toBe('M7 7L8 8');
  });

  it('AC-A11Y-03 renders nothing, and no focusable element, when the file fails to load', async () => {
    const fixture = render('missing');
    http
      .expectOne('/assets/icons/missing.svg')
      .flush('not found', { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).querySelector('svg')).toBeNull();
  });
});
