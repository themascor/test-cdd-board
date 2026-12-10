import { Overlay, type OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import {
  DestroyRef,
  Directive,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  type WritableSignal,
} from '@angular/core';

import { NetworkStatus } from '@core/network/network-status';

import { ACTIVATION_KEYS, TOOLTIP_POSITIONS } from './offline-disabled.constants';
import { OfflineTooltipComponent } from './components/offline-tooltip/offline-tooltip.component';

/**
 * Disables its host while the browser is offline (AD-38). The host gets
 * `aria-disabled="true"`, not `disabled`, so it stays focusable; click, Enter and Space are
 * stopped in the capture phase, so its own handlers never run. On hover and focus a tooltip
 * (a CDK overlay with `role="tooltip"`) explains why, linked by `aria-describedby`. Online the
 * directive does nothing. A host's own `aria-describedby` is kept, but only as a static attribute
 * read once: a host that binds `[attr.aria-describedby]` itself would conflict.
 */
@Directive({
  selector: '[appOfflineDisabled]',
  host: {
    '[attr.aria-disabled]': 'offline() ? "true" : null',
    '[attr.aria-describedby]': 'describedBy()',
    '(mouseenter)': 'hovered.set(true)',
    '(mouseleave)': 'leave(hovered)',
    '(focus)': 'focused.set(true)',
    '(blur)': 'leave(focused)',
    '(keydown.escape)': 'dismiss()',
  },
})
export class OfflineDisabledDirective {
  private static nextId = 1;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly overlay = inject(Overlay);
  private readonly online = inject(NetworkStatus).online;

  private readonly ownDescribedBy = this.host.getAttribute('aria-describedby');
  private readonly tooltipId = `app-offline-tooltip-${String(OfflineDisabledDirective.nextId++)}`;
  private overlayRef: OverlayRef | undefined;
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);
  private readonly dismissed = signal(false);

  protected readonly offline = computed(() => !this.online());
  private readonly tooltipShown = computed(
    () => this.offline() && !this.dismissed() && (this.hovered() || this.focused()),
  );
  protected readonly describedBy = computed(() => {
    const ids = [this.ownDescribedBy, this.tooltipShown() ? this.tooltipId : null].filter(Boolean);
    return ids.length > 0 ? ids.join(' ') : null;
  });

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
    inject(DestroyRef).onDestroy(() => {
      this.host.removeEventListener('click', swallow, { capture: true });
      this.host.removeEventListener('keydown', swallowActivationKey, { capture: true });
      this.host.removeEventListener('keyup', swallowActivationKey, { capture: true });
      this.overlayRef?.dispose();
    });
  }

  /** The pointer or focus left: the tooltip may show again after Escape once both have left. */
  protected leave(source: WritableSignal<boolean>): void {
    source.set(false);
    if (!this.hovered() && !this.focused()) {
      this.dismissed.set(false);
    }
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
