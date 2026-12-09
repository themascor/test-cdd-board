import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { AccountStore } from '../state/account.store';
import {
  BREADCRUMB_SEPARATOR,
  INITIALS_WORD_COUNT,
  LOGO_SIZE_PX,
} from './account-header.constants';

/**
 * The Account page's breadcrumb and header: logo (or the name's initials), the name as the
 * page's `h1`, the address, the Existing account number, the Broker and the Underwriter.
 */
@Component({
  selector: 'app-account-header',
  imports: [NgOptimizedImage, RouterLink, TranslatePipe],
  templateUrl: './account-header.component.html',
  host: { class: 'block min-[1920px]:-ml-[3px]' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountHeader {
  /** The account the page shows. */
  protected readonly account = inject(AccountStore).account;

  protected readonly logoSize = LOGO_SIZE_PX;
  protected readonly separator = BREADCRUMB_SEPARATOR;

  /** The first letters of the name's first words, for an account without a logo. */
  protected readonly initials = computed(() =>
    this.account()
      .name.split(/\s+/)
      .filter((word) => word !== '')
      .slice(0, INITIALS_WORD_COUNT)
      .map((word) => word.charAt(0).toUpperCase())
      .join(''),
  );
}
