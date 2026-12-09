import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideTranslateLoader, provideTranslateService } from '@ngx-translate/core';

import { SelectHostComponent } from './select-host.component';
import { HostTranslations } from './host-translations';

// A page of the e2e tests (e2e/select.spec.ts): the select and the field error in a form, with
// the app's own styles, built by `ng build` and served by the test.
void bootstrapApplication(SelectHostComponent, {
  providers: [
    provideHttpClient(),
    provideTranslateService({
      lang: 'en',
      fallbackLang: 'en',
      loader: provideTranslateLoader(HostTranslations),
    }),
  ],
});
