import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { DIALOG_DATA } from '@angular/cdk/dialog';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';

import type { Policy } from '@api/index';
import { IconFiles } from '@shared/components/icon/icon-files.service';
import { provideTestTranslations } from '@testing/index';

import type { PolicyDialogData } from './models/policy-dialog.model';
import { PolicyDialog } from './policy-dialog.component';
import { POLICY_DIALOG_TITLE_ID } from './policy-dialog.constants';

const EXISTING: Policy = {
  id: 7,
  version: 3,
  accountId: 3,
  policyNo: '17030212',
  lob: 'Marine Cargo',
  status: 'Active',
  effective: '2026-06-30',
  expiration: '2027-06-30',
  premium: 625000,
  expiringPremium: 605000,
  expiringTech: 587500,
  renewalToTech: 610000,
  renewalTech: 620000,
  lossRatio: 22,
};

async function renderDialog(data: PolicyDialogData) {
  return render(PolicyDialog, {
    providers: [
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: DIALOG_DATA, useValue: data },
      // The select's chevron is an icon; its file is not under test.
      { provide: IconFiles, useValue: { load: () => of('<svg></svg>') } },
    ],
  });
}

describe('PolicyDialog', () => {
  it('AC-POL-02 titles a new policy "New policy", in the heading that labels the dialog', async () => {
    await renderDialog({ policy: null, cancel: vi.fn() });

    const title = screen.getByRole('heading', { level: 2, name: 'New policy' });
    expect(title.id).toBe(POLICY_DIALOG_TITLE_ID);
  });

  it('AC-POL-02 titles a policy being edited "Edit policy" and fills the form with it', async () => {
    await renderDialog({ policy: EXISTING, cancel: vi.fn() });

    expect(screen.getByRole('heading', { level: 2, name: 'Edit policy' })).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Policy number').value).toBe('17030212');
  });

  it('AC-POL-02 Cancel leaves the form route through the dialog data', async () => {
    const cancel = vi.fn();
    await renderDialog({ policy: null, cancel });

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(cancel).toHaveBeenCalledOnce();
  });
});
