import type { TranslateService } from '@ngx-translate/core';
import type { Observable } from 'rxjs';

import { STATUS_CHOICES } from './communication.constants';
import type { LabelsByKey } from './models/messages.model';

/** The Status select's labels by translation key, which follow the active language. */
export function labelsOf(translate: TranslateService): Observable<LabelsByKey> {
  // `stream` is typed loosely: given several keys it emits an object of translations by key.
  return translate.stream(
    STATUS_CHOICES.map((choice) => choice.labelKey),
  ) as Observable<LabelsByKey>;
}
