import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DIALOG_DATA } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';

import type { Account, AccountOptions } from '@api/index';
import { IconFiles } from '@shared/components/icon/icon-files.service';
import { provideTestTranslations } from '@testing/index';

import type { AccountDialogData } from './models/account-dialog.model';
import { AccountDialog } from './account-dialog.component';
import { ACCOUNT_DIALOG_TITLE_ID } from './account-dialog.constants';

const OPTIONS: AccountOptions = {
  segments: ['Enterprise', 'Mid-Market'],
  lines: ['Marine Cargo', 'Property'],
  brokers: ['Aon', 'Marsh'],
  underwriters: ['Dana Lee', 'Sam Roy'],
  stages: ['Submitted', 'Review', 'Quote', 'Bind', 'Issue', 'Renew'],
};

const EXISTING: Account = {
  id: 7,
  version: 3,
  name: 'Acme Corp',
  segment: 'Mid-Market',
  status: 'Under review',
  owner: 1,
  line: 'Property',
  broker: 'Marsh',
  renewalDate: '2030-01-31',
  premium: 125000,
  ratedPremium: 130000,
  lossRatio: 22.5,
  appetite: 'Cautious',
  triage: 42,
  winnability: 'Weak',
  address: { line1: '1 Main St', line2: 'Springfield' },
  accountNumber: '12345',
  underwriter: 'Dana Lee',
  logoUrl: null,
  stage: 'Quote',
  compliance: [],
  metrics: { lossRatioTarget: 0, premiumGrowthPct: 0, writtenPremium: 0, premiumTarget: 0 },
};

async function renderDialog(data: AccountDialogData) {
  const view = await render(AccountDialog, {
    providers: [
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: DIALOG_DATA, useValue: data },
      // The select's chevron is an icon; its file is not under test.
      { provide: IconFiles, useValue: { load: () => of('<svg></svg>') } },
    ],
  });
  TestBed.inject(HttpTestingController).expectOne('/api/accountOptions').flush(OPTIONS);
  await view.fixture.whenStable();
  return view;
}

describe('AccountDialog', () => {
  it('AC-MANAGE-02 titles a new account "New account", in the heading that labels the dialog', async () => {
    await renderDialog({ account: null, cancel: vi.fn(), save: vi.fn() });

    const title = screen.getByRole('heading', { level: 2, name: 'New account' });
    expect(title.id).toBe(ACCOUNT_DIALOG_TITLE_ID);
  });

  it('AC-MANAGE-02 AC-MANAGE-04 titles an account being edited "Edit account" and fills the form with it', async () => {
    await renderDialog({ account: EXISTING, cancel: vi.fn(), save: vi.fn() });

    expect(screen.getByRole('heading', { level: 2, name: 'Edit account' })).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Account name').value).toBe('Acme Corp');
    expect(screen.getByLabelText<HTMLInputElement>('Account number').value).toBe('12345');
  });

  it('AC-MANAGE-02 Cancel hands the cancel to the dialog data', async () => {
    const cancel = vi.fn();
    await renderDialog({ account: null, cancel, save: vi.fn() });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }));

    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('AC-MANAGE-02 Save on a valid form hands the form value to the dialog data', async () => {
    const save = vi.fn();
    await renderDialog({ account: EXISTING, cancel: vi.fn(), save });
    TestBed.inject(HttpTestingController).match('/api/accounts/check-unique');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Save' }));

    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[0]).toMatchObject({ name: 'Acme Corp', accountNumber: '12345' });
  });
});
