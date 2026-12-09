import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { IconFiles } from '@shared/components/icon/icon-files.service';
import { ToastService } from '@shared/components/toast/toast.service';
import { provideTestTranslations } from '@testing/index';

import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: IconFiles, useValue: { load: () => of('<svg></svg>') } },
        provideTestTranslations(),
      ],
    }).compileComponents();
  });

  it('renders a router outlet as the shell', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('router-outlet')).not.toBeNull();
  });

  it('AC-UI-08 AC-A11Y-08 shows the toasts any page asks for, in the polite region', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    TestBed.inject(ToastService).show('common.toast.notAvailable');
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const region = host.querySelector('[aria-live="polite"]');
    expect(region?.textContent).toContain('Not available in this demo');
  });
});
