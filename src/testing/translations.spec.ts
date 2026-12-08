import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import en from '../../public/assets/i18n/en.json';
import { provideTestTranslations } from './translations';

@Component({
  selector: 'app-probe',
  imports: [TranslatePipe],
  template: `<p>{{ 'common.notBuilt.title' | translate }}</p>`,
})
class Probe {}

describe('test translations', () => {
  it('AC-I18N-02 en.json holds the namespaces of every UI Ticket, as AD-04 lists them', () => {
    expect(Object.keys(en)).toEqual([
      'common',
      'errors',
      'shell',
      'comingSoon',
      'dashboard',
      'account',
      'policy',
    ]);
  });

  it('AC-I18N-02 the test providers load the real en.json as the English language', () => {
    TestBed.configureTestingModule({ providers: [provideTestTranslations()] });
    const translate = TestBed.inject(TranslateService);
    expect(translate.getCurrentLang()).toBe('en');
    expect(translate.instant('common.notBuilt.title')).toBe('Not built yet');
  });

  it('AC-I18N-01 a template pipe renders the English text of its key', async () => {
    TestBed.configureTestingModule({ imports: [Probe], providers: [provideTestTranslations()] });
    const fixture = TestBed.createComponent(Probe);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toBe('Not built yet');
  });
});
