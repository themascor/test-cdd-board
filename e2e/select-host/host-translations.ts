import { TranslateLoader, TranslationObject } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';

/** The few texts of the host page, so its template follows the app's rule of no raw strings. */
export class HostTranslations extends TranslateLoader {
  getTranslation(): Observable<TranslationObject> {
    return of({
      host: {
        status: 'Status',
        choose: 'Choose a status',
        required: 'Choose a status.',
        save: 'Save',
        after: 'After',
        saved: 'Saved',
      },
    });
  }
}
