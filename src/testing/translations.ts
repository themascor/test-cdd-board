import { EnvironmentProviders, Provider } from '@angular/core';
import {
  TranslateLoader,
  TranslationObject,
  provideTranslateLoader,
  provideTranslateService,
} from '@ngx-translate/core';
import { Observable, of } from 'rxjs';

import en from '../../public/assets/i18n/en.json';

/** Serves the real `public/assets/i18n/en.json` without an HTTP round trip. */
class EnglishFileLoader extends TranslateLoader {
  getTranslation(): Observable<TranslationObject> {
    return of(en);
  }
}

/**
 * Providers that load the real `public/assets/i18n/en.json`, with English as the language, so a
 * unit test asserts the same English text the app shows (AD-14).
 */
export function provideTestTranslations(): (Provider | EnvironmentProviders)[] {
  return [
    provideTranslateService({
      lang: 'en',
      fallbackLang: 'en',
      loader: provideTranslateLoader(EnglishFileLoader),
    }),
  ];
}
