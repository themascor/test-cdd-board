import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';

import { BASE_PATH_DEFAULT } from '@api/index';
import { API_INTERCEPTORS } from '@core/http/api-interceptors';
import { withPageTransition } from '@core/navigation/page-transition';
import { provideAppServiceWorker } from '@core/service-worker/service-worker.provider';

import { APP_ROUTES } from './app.routes';

export const APP_CONFIG: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      APP_ROUTES,
      withComponentInputBinding(),
      // AD-16: `/dashboard#my-accounts` and in-page targets scroll into view.
      withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }),
      // AD-29: fade and slide the page content when the page changes.
      withPageTransition(),
    ),
    // AD-12: the five interceptors, in the order the list gives; they act on `/api` only.
    provideHttpClient(withInterceptors([...API_INTERCEPTORS])),
    // AD-08: the generated client's base path (the token alone, so no unused DI interceptor is registered); the dev server and Render proxy `/api` to the Mock API.
    { provide: BASE_PATH_DEFAULT, useValue: '/api' },
    // AD-37: the service worker runs in production builds only; `npm start` has none (AC-PWA-06).
    provideAppServiceWorker(isDevMode()),
    // English is the only locale (DEC-25); `public/assets/i18n/en.json` is served at
    // `/assets/i18n/en.json`.
    provideTranslateService({
      lang: 'en',
      fallbackLang: 'en',
      loader: provideTranslateHttpLoader({ prefix: '/assets/i18n/', suffix: '.json' }),
    }),
  ],
};
