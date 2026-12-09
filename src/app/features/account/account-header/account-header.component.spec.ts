import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { render, screen, within } from '@testing-library/angular';

import type { Account } from '@api/index';
import { provideTestTranslations } from '@testing/index';

import { MARITIME_LOGISTICS } from '../data/account.fixture';
import { AccountStore } from '../state/account.store';
import { AccountHeader } from './account-header.component';

async function renderHeader(account: Account = MARITIME_LOGISTICS) {
  return render(AccountHeader, {
    providers: [
      provideTestTranslations(),
      provideRouter([]),
      { provide: AccountStore, useValue: { account: signal(account) } },
    ],
  });
}

describe('AccountHeader', () => {
  describe('the breadcrumb', () => {
    it('AC-ACCT-02 reads "Dashboard // Accounts // <account name>"', async () => {
      await renderHeader();

      const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
      expect(breadcrumb.textContent.replace(/\s+/g, ' ').trim()).toBe(
        'Dashboard // Accounts // Maritime Logistics Corp',
      );
    });

    it('AC-ACCT-02 links Dashboard to /dashboard and Accounts to /dashboard#my-accounts (AC-SHELL-05, AD-16)', async () => {
      await renderHeader();
      const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });

      expect(
        within(breadcrumb)
          .getAllByRole('link')
          .map((link) => link.textContent.trim()),
      ).toEqual(['Dashboard', 'Accounts']);
      expect(within(breadcrumb).getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe(
        '/dashboard',
      );
      expect(within(breadcrumb).getByRole('link', { name: 'Accounts' }).getAttribute('href')).toBe(
        '/dashboard#my-accounts',
      );
    });

    it('AC-ACCT-02 marks the account name, which is not a link, with aria-current="page"', async () => {
      await renderHeader();
      const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });

      const current = breadcrumb.querySelector('[aria-current="page"]');
      expect(current?.textContent.trim()).toBe('Maritime Logistics Corp');
      expect(current?.closest('a')).toBeNull();
      expect(breadcrumb.querySelectorAll('[aria-current]')).toHaveLength(1);
    });
  });

  describe('the header', () => {
    it('AC-ACCT-03 shows the account name as the page h1', async () => {
      await renderHeader();

      expect(
        screen.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' }),
      ).toBeTruthy();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    });

    it('AC-ACCT-03 shows the two address lines', async () => {
      await renderHeader();

      expect(screen.getByText('425 Harbor Boulevard, Suite 300')).toBeTruthy();
      expect(screen.getByText('Seattle, WA 98104')).toBeTruthy();
    });

    it('AC-ACCT-03 shows the Existing account number, the Broker and the Underwriter under their labels', async () => {
      const { container } = await renderHeader();

      const facts = [...container.querySelectorAll('dl > div')].map((fact) => [
        fact.querySelector('dt')?.textContent.trim(),
        fact.querySelector('dd')?.textContent.trim(),
      ]);
      expect(facts).toEqual([
        ['Existing account', '54383'],
        ['Broker', 'Marsh McLennan'],
        ['Underwriter', 'Kate Johnson'],
      ]);
    });

    it('AC-ACCT-03 AC-PERF-05 shows the logo as an optimized image with width, height and priority', async () => {
      await renderHeader();

      const logo = screen.getByRole('img', { name: 'Maritime Logistics Corp logo' });
      expect(logo.getAttribute('src')).toBe('/assets/images/maritime-logistics-logo.png');
      expect(logo.getAttribute('width')).toBe('102');
      expect(logo.getAttribute('height')).toBe('102');
      expect(logo.getAttribute('fetchpriority')).toBe('high');
    });

    it.each([
      ['NAMEX Tech Solutions', 'NT'],
      ['Harborview Cold Storage', 'HC'],
      ['Acme', 'A'],
    ])(
      'AC-ACCT-03 without a logoUrl shows the initials of "%s", %s, in place of the logo',
      async (name, initials) => {
        const { container } = await renderHeader({ ...MARITIME_LOGISTICS, name, logoUrl: null });

        expect(screen.queryByRole('img')).toBeNull();
        expect(container.querySelector('[data-logo-initials]')?.textContent.trim()).toBe(initials);
      },
    );
  });
});
