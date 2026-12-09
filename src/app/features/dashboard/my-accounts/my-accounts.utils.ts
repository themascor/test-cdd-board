import type { TranslateService } from '@ngx-translate/core';
import type { Observable } from 'rxjs';

import type { LabelsByKey } from './models/my-accounts.model';
import { FILTER_LABEL_KEYS } from './my-accounts.constants';

/** The filter selects' labels by translation key, which follow the active language. */
export function labelsOf(translate: TranslateService): Observable<LabelsByKey> {
  // `stream` is typed loosely: given several keys it emits an object of translations by key.
  return translate.stream([...FILTER_LABEL_KEYS]) as Observable<LabelsByKey>;
}
