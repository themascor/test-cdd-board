import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import type { Account, ComplianceItem } from '../../../../api/generated';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { provideTestTranslations } from '../../../../../testing';
import { MARITIME_LOGISTICS } from '../../data/account.fixture';
import { AccountStore } from '../../state/account.store';
import { Compliance } from './compliance.component';

const ITEMS: ComplianceItem[] = [
  { id: 1, label: 'KYC verification', done: true },
  { id: 2, label: 'Required Documentation', done: true },
  { id: 3, label: 'Regulatory approval', done: false },
  { id: 4, label: 'Financial Verification', done: false },
];

async function renderCompliance(compliance: ComplianceItem[] = ITEMS) {
  const account = signal<Account>({ ...MARITIME_LOGISTICS, compliance });
  const view = await render(Compliance, {
    providers: [provideTestTranslations(), { provide: AccountStore, useValue: { account } }],
  });
  return { ...view, account };
}

/** The items as the page shows them: label and the colour role of the icon. */
function readItems() {
  return screen.getAllByRole('listitem').map((item) => {
    const icon = item.querySelector('[data-compliance-icon]');
    return {
      label: item.querySelector('[data-compliance-label]')?.textContent.trim(),
      done: icon?.classList.contains('text-success') ?? false,
      pending: icon?.classList.contains('text-text-subtle') ?? false,
    };
  });
}

describe('Compliance', () => {
  it('AC-ACCT-10 lists the account\'s compliance items in order under the heading "Compliance & Documentation"', async () => {
    await renderCompliance();

    expect(screen.getByRole('heading', { name: 'Compliance & Documentation' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Compliance & Documentation' })).toBeTruthy();
    expect(readItems().map((item) => item.label)).toEqual([
      'KYC verification',
      'Required Documentation',
      'Regulatory approval',
      'Financial Verification',
    ]);
  });

  it('AC-ACCT-10 draws a check in the success colour for a done item and a dashed circle for the others', async () => {
    await renderCompliance();

    expect(readItems().map((item) => [item.label, item.done, item.pending])).toEqual([
      ['KYC verification', true, false],
      ['Required Documentation', true, false],
      ['Regulatory approval', false, true],
      ['Financial Verification', false, true],
    ]);
  });

  it('AC-ACCT-10 names each item as done or not done for a screen reader', async () => {
    await renderCompliance();

    expect(
      screen
        .getAllByRole('listitem')
        .map((item) => item.querySelector('[data-compliance-state]')?.textContent.trim()),
    ).toEqual(['Done', 'Done', 'Not done', 'Not done']);
  });

  it('AC-ACCT-10 "See history" shows the info toast "Not available in this demo"', async () => {
    await renderCompliance();

    await userEvent.click(screen.getByRole('button', { name: /See history/ }));

    expect(
      TestBed.inject(ToastService)
        .toasts()
        .map(({ messageKey, kind }) => ({ messageKey, kind })),
    ).toEqual([{ messageKey: 'common.toast.notAvailable', kind: 'info' }]);
  });

  it('AC-ACCT-10 says there are no compliance items when the account has none', async () => {
    await renderCompliance([]);

    expect(screen.getByText('No compliance items.')).toBeTruthy();
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('AC-ACCT-10 follows the account to another set of items', async () => {
    const { account, fixture } = await renderCompliance();

    account.set({
      ...MARITIME_LOGISTICS,
      compliance: [{ id: 9, label: 'Sanctions check', done: true }],
    });
    fixture.detectChanges();

    expect(readItems().map((item) => item.label)).toEqual(['Sanctions check']);
  });
});
