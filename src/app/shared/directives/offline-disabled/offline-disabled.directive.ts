import { Directive } from '@angular/core';

/** Disables its host while the browser is offline (AC-PWA-11, AD-38). */
@Directive({ selector: '[appOfflineDisabled]' })
export class OfflineDisabledDirective {}
