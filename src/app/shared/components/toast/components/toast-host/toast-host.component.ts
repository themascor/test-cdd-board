import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { TOAST_GLIDE_TRANSITION, TOAST_SELECTOR } from '../../toast.constants';
import { ToastService } from '../../toast.service';
import { ToastComponent } from '../../toast.component';

/**
 * The toasts on screen, in the top-right corner and filling downward: info and success in one
 * `aria-live="polite"` region, errors below them as `role="alert"`. Toasts slide
 * and fade in and out (`animate.enter` and `animate.leave`); when one leaves, the toasts under it
 * glide up into the freed space. Projected content, such as the new-version prompt, sits between
 * the two regions.
 */
@Component({
  selector: 'app-toast-host',
  imports: [ToastComponent, TranslatePipe],
  templateUrl: './toast-host.component.html',
  styleUrl: './toast-host.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastHostComponent {
  // The e2e (`e2e/toast.spec.ts`) reaches the toasts through this field's name via `window.ng`;
  // rename it there too.
  private readonly service = inject(ToastService);
  private readonly stack = viewChild.required<ElementRef<HTMLElement>>('stack');

  /** Where each toast sat after the last change to the stack, in pixels from the stack's top. */
  private positions = new Map<HTMLElement, number>();

  protected readonly polite = computed(() =>
    this.service.toasts().filter((toast) => toast.kind !== 'error'),
  );
  protected readonly alerts = computed(() =>
    this.service.toasts().filter((toast) => toast.kind === 'error'),
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const stack = this.stack().nativeElement;
      this.positions = this.measure(stack);
      // A toast leaving the DOM, or one entering above another, moves the toasts below it.
      const observer = new MutationObserver(() => {
        this.reflow(stack);
      });
      observer.observe(stack, { childList: true, subtree: true });
      destroyRef.onDestroy(() => {
        observer.disconnect();
      });
    });
  }

  protected dismiss(id: number): void {
    this.service.dismiss(id);
  }

  private measure(stack: HTMLElement): Map<HTMLElement, number> {
    const positions = new Map<HTMLElement, number>();
    for (const toast of stack.querySelectorAll<HTMLElement>(TOAST_SELECTOR)) {
      positions.set(toast, toast.offsetTop);
    }
    return positions;
  }

  /** FLIP: a toast that moved is drawn where it was, then transitions to where it is. */
  private reflow(stack: HTMLElement): void {
    const before = this.positions;
    this.positions = this.measure(stack);
    for (const [toast, top] of this.positions) {
      const was = before.get(toast);
      if (was !== undefined && was !== top) this.glide(toast, was - top);
    }
  }

  private glide(toast: HTMLElement, offset: number): void {
    toast.style.transition = 'none';
    toast.style.transform = `translateY(${String(offset)}px)`;
    toast.getBoundingClientRect(); // flush, so the transition below starts from the offset
    toast.style.transition = TOAST_GLIDE_TRANSITION;
    toast.style.transform = '';
    // A transition that never runs (reduced motion) is cancelled, not ended: clear on either.
    const clear = (): void => {
      toast.style.transition = '';
      toast.removeEventListener('transitionend', clear);
      toast.removeEventListener('transitioncancel', clear);
    };
    toast.addEventListener('transitionend', clear);
    toast.addEventListener('transitioncancel', clear);
  }
}
