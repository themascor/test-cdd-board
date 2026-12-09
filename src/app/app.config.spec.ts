import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';

import en from '../../public/assets/i18n/en.json';
import { APP_CONFIG as appConfig } from './app.config';

describe('appConfig translations', () => {
  it('AC-I18N-02 loads /assets/i18n/en.json over HTTP and defaults to English', () => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    const translate = TestBed.inject(TranslateService);
    TestBed.inject(HttpTestingController).expectOne('/assets/i18n/en.json').flush(en);
    expect(translate.getCurrentLang()).toBe('en');
    expect(translate.getFallbackLang()).toBe('en');
    expect(translate.instant('common.notBuilt.title')).toBe('Not built yet');
  });
});
