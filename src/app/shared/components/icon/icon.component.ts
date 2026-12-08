import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injectable,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { catchError, type Observable, shareReplay, throwError } from 'rxjs';

const ICON_FOLDER = '/assets/icons';
/** A plain file name: nothing that could climb out of the icon folder or add a query. */
const ICON_NAME = /^[a-z0-9-]+$/;

/** Fetches each icon file once per name and shares the markup with every icon that shows it. */
@Injectable({ providedIn: 'root' })
class IconFiles {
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

/**
 * An SVG icon from `/assets/icons/<name>.svg`, inlined so it inherits `currentColor` (AD-11).
 * The icon is decorative: it is hidden from assistive technology, so an icon-only button
 * carries its own translated `aria-label`.
 */
@Component({
  selector: 'app-icon',
  templateUrl: './icon.component.html',
  styleUrl: './icon.component.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconComponent {
  /** The icon file's name, without folder or extension. */
  readonly name = input.required<string>();

  private readonly files = inject(IconFiles);
  private readonly sanitizer = inject(DomSanitizer);

  private readonly file = rxResource({
    // An invalid name makes no request, so the icon renders nothing.
    params: () => (ICON_NAME.test(this.name()) ? this.name() : undefined),
    stream: ({ params }) => this.files.load(params),
  });

  protected readonly markup = computed<SafeHtml | null>(() => {
    if (!this.file.hasValue()) return null;
    // The files are this app's own static assets, so the markup is trusted.
    return this.sanitizer.bypassSecurityTrustHtml(
      this.file.value().replace(/<svg\b/, '<svg aria-hidden="true" focusable="false"'),
    );
  });
}
