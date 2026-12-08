import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, type Observable, shareReplay, throwError } from 'rxjs';

import { ICON_FOLDER } from './icon.constants';

/** Fetches each icon file once per name and shares the markup with every icon that shows it. */
@Injectable({ providedIn: 'root' })
export class IconFiles {
  private readonly http = inject(HttpClient);
  private readonly files = new Map<string, Observable<string>>();

  load(name: string): Observable<string> {
    let file = this.files.get(name);
    if (!file) {
      file = this.http.get(`${ICON_FOLDER}/${name}.svg`, { responseType: 'text' }).pipe(
        // A failed file is forgotten, so the next icon with that name tries again.
        catchError((error: unknown) => {
          this.files.delete(name);
          return throwError(() => error);
        }),
        shareReplay(1),
      );
      this.files.set(name, file);
    }
    return file;
  }
}
