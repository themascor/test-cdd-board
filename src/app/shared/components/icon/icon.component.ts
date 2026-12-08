import { Component, input } from '@angular/core';

/** An SVG icon from `/assets/icons/<name>.svg`, inlined and decorative (AD-11). */
@Component({
  selector: 'app-icon',
  templateUrl: './icon.component.html',
})
export class IconComponent {
  /** The icon file's name, without folder or extension. */
  readonly name = input.required<string>();
}
