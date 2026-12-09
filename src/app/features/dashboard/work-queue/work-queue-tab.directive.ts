import type { FocusableOption } from '@angular/cdk/a11y';
import { Directive, ElementRef, inject } from '@angular/core';

/** A tab button of the Work Queue card, which the card's `FocusKeyManager` moves focus between. */
@Directive({ selector: '[appWorkQueueTab]' })
export class WorkQueueTabItem implements FocusableOption {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  focus(): void {
    this.element.nativeElement.focus();
  }
}
