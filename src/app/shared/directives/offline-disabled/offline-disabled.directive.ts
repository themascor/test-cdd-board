import { Overlay, type OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { DestroyRef, Directive, ElementRef, computed, effect, inject, signal } from '@angular/core';

import { NetworkStatus } from '@core/network/network-status';

import { ACTIVATION_KEYS, TOOLTIP_POSITIONS } from './offline-disabled.constants';
import { OfflineTooltipComponent } from './offline-tooltip.component';

let nextTooltipId = 1;

/**
 * Disables its host while the browser is offline (AC-PWA-11, AD-38). The host gets
 * `aria-disabled="true"`, not `disabled`, so it stays focusable; click, Enter and Space are
 * stopped in the capture phase, so its own handlers never run. On hover and focus a tooltip
 * (a CDK overlay with `role="tooltip"`) explains why, linked by `aria-describedby`. Online the
 * directive does nothing.
 */
@Directive({
  selector: '[appOfflineDisabled]',
  host: {
    '[attr.aria-disabled]': 'offline() ? "true" : null',
    '[attr.aria-describedby]': 'describedBy()',
    '(mouseenter)': 'hovered.set(true)',
    '(mouseleave)': 'hovered.set(false)',
    '(focus)': 'focused.set(true)',
    '(blur)': 'focused.set(false)',
    '(keydown.escape)': 'dismiss()',
  },
})
export class OfflineDisabledDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly overlay = inject(Overlay);
  private readonly online = inject(NetworkStatus).online;

  private readonly tooltipId = `app-offline-tooltip-${String(nextTooltipId++)}`;
  private overlayRef: OverlayRef | undefined;
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);
  private readonly dismissed = signal(false);

  protected readonly offline = computed(() => !this.online());
  private readonly tooltipShown = computed(
    () => this.offline() && !this.dismissed() && (this.hovered() || this.focused()),
  );
  protected readonly describedBy = computed(() => (this.tooltipShown() ? this.tooltipId : null));

  constructor() {
    const swallow = (event: Event): void => {
      if (this.offline()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    const swallowActivationKey = (event: KeyboardEvent): void => {
      if (ACTIVATION_KEYS.includes(event.key)) {
        swallow(event);
      }
    };
    this.host.addEventListener('click', swallow, { capture: true });
    this.host.addEventListener('keydown', swallowActivationKey, { capture: true });
    this.host.addEventListener('keyup', swallowActivationKey, { capture: true });

    effect(() => {
      if (this.tooltipShown()) {
        this.showTooltip();
      } else {
        this.hideTooltip();
      }
    });
    effect(() => {
      // A new tooltip may show again after Escape once the pointer or focus has left.
      if (!this.hovered() && !this.focused()) {
        this.dismissed.set(false);
      }
    });

    inject(DestroyRef).onDestroy(() => {
      this.host.removeEventListener('click', swallow, { capture: true });
      this.host.removeEventListener('keydown', swallowActivationKey, { capture: true });
      this.host.removeEventListener('keyup', swallowActivationKey, { capture: true });
      this.overlayRef?.dispose();
    });
  }

  protected dismiss(): void {
    this.dismissed.set(true);
  }

  private showTooltip(): void {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- the CDK types the config as the class OverlayConfig, which is only a plain options bag.
    this.overlayRef ??= this.overlay.create({
      positionStrategy: this.overlay
        .position()
        .flexibleConnectedTo(this.host)
        .withPositions([...TOOLTIP_POSITIONS]),
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
    });
    if (!this.overlayRef.hasAttached()) {
      const tooltip = this.overlayRef.attach(new ComponentPortal(OfflineTooltipComponent));
      tooltip.setInput('tooltipId', this.tooltipId);
    }
  }

  private hideTooltip(): void {
    if (this.overlayRef?.hasAttached()) {
      this.overlayRef.detach();
    }
  }
}
