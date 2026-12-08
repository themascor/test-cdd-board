import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { render } from '@testing-library/angular';

import { IconComponent } from './icon.component';

const ICON = (path: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="${path}" fill="none" stroke="currentColor"/></svg>`;

describe('IconComponent', () => {
  let http: HttpTestingController;

  async function renderIcon(name: string) {
    const view = await render(IconComponent, {
      inputs: { name },
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    return view;
  }

  afterEach(() => {
    http.verify();
  });

  it('AC-ARCH-05 AC-A11Y-03 inlines the named file as a decorative svg that inherits currentColor', async () => {
    const { container, fixture } = await renderIcon('nav-accounts');
    http.expectOne('/assets/icons/nav-accounts.svg').flush(ICON('M1 1L2 2'));
    await fixture.whenStable();

    // An aria-hidden element has no role, so the svg is found through the container.
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
    expect(svg?.querySelector('path')?.getAttribute('stroke')).toBe('currentColor');
  });

  it('AC-ARCH-05 loads each icon file once per name, however many icons show it', async () => {
    const { container, fixture } = await render(
      '<app-icon name="search" /><app-icon name="search" />',
      {
        imports: [IconComponent],
        providers: [provideHttpClient(), provideHttpClientTesting()],
      },
    );
    http = TestBed.inject(HttpTestingController);
    http.expectOne('/assets/icons/search.svg').flush(ICON('M3 3L4 4'));
    await fixture.whenStable();

    expect(container.querySelectorAll('svg')).toHaveLength(2);
  });

  it('AC-ARCH-05 shows the other file when the name changes', async () => {
    const { container, fixture, rerender } = await renderIcon('arrow-left');
    http.expectOne('/assets/icons/arrow-left.svg').flush(ICON('M5 5L6 6'));
    await fixture.whenStable();

    await rerender({ inputs: { name: 'arrow-right' }, partialUpdate: true });
    fixture.detectChanges();
    http.expectOne('/assets/icons/arrow-right.svg').flush(ICON('M7 7L8 8'));
    await fixture.whenStable();

    expect(container.querySelector('path')?.getAttribute('d')).toBe('M7 7L8 8');
  });

  it('AC-A11Y-03 renders nothing, and no focusable element, when the file fails to load', async () => {
    const { container, fixture } = await renderIcon('missing');
    http
      .expectOne('/assets/icons/missing.svg')
      .flush('not found', { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(container.querySelector('svg')).toBeNull();
  });

  it('AC-ARCH-05 requests nothing for a name that is not a plain icon file name', async () => {
    const { container, fixture } = await renderIcon('../../api/accounts?x=');
    fixture.detectChanges();

    http.expectNone(() => true);
    expect(container.querySelector('svg')).toBeNull();
  });
});
