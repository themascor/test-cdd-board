import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';

import { IconFiles } from './icon-files.service';
import { ICON_NAME } from './icon.constants';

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
