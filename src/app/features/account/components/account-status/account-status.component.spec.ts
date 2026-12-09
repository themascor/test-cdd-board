import { signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';

import type { Account } from '../../../../api/generated';
import { provideTestTranslations } from '../../../../../testing';
import { MARITIME_LOGISTICS } from '../../data/account.fixture';
import { AccountStore } from '../../state/account.store';
import { AccountStatus } from './account-status.component';

const STEPS = ['Submitted', 'Review', 'Quote', 'Bind', 'Issue', 'Renew'];

async function renderStatus(stage: string) {
  const account = signal<Account>({ ...MARITIME_LOGISTICS, stage });
  const view = await render(AccountStatus, {
    providers: [provideTestTranslations(), { provide: AccountStore, useValue: { account } }],
  });
  return { ...view, account };
}

/** The steps as the page shows them: label, whether the check is drawn, and the icon's colour role. */
function readSteps() {
  return screen.getAllByRole('listitem').map((step) => {
    const icon = step.querySelector('[data-step-icon]');
    return {
      label: step.querySelector('[data-step-label]')?.textContent.trim(),
      done: icon?.classList.contains('text-success') ?? false,
      pending: icon?.classList.contains('text-text-subtle') ?? false,
      current: step.getAttribute('aria-current'),
    };
  });
}

describe('AccountStatus', () => {
  it('AC-ACCT-09 shows the heading "Account Status" and the steps Submitted, Review, Quote, Bind, Issue and Renew in order', async () => {
    await renderStatus('Issue');

    expect(screen.getByRole('heading', { name: 'Account Status' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Account Status' })).toBeTruthy();
    expect(readSteps().map((step) => step.label)).toEqual(STEPS);
  });

  it('AC-ACCT-09 draws a check in the success colour up to and including the stage, and a dashed circle after it (DEC-23: Issue completed, Renew next)', async () => {
    await renderStatus('Issue');

    expect(readSteps().map((step) => [step.label, step.done, step.pending])).toEqual([
      ['Submitted', true, false],
      ['Review', true, false],
      ['Quote', true, false],
      ['Bind', true, false],
      ['Issue', true, false],
      ['Renew', false, true],
    ]);
  });

  it('AC-ACCT-09 puts aria-current="step" on the step after the stage, and on no other', async () => {
    await renderStatus('Issue');

    expect(readSteps().map((step) => step.current)).toEqual([null, null, null, null, null, 'step']);
  });

  it.each([
    ['Submitted', 1, 'Review'],
    ['Review', 2, 'Quote'],
    ['Quote', 3, 'Bind'],
    ['Bind', 4, 'Issue'],
  ])(
    'AC-ACCT-09 an account at stage %s has %i completed steps and %s as its next step',
    async (stage, completed, next) => {
      await renderStatus(stage);

      const steps = readSteps();
      expect(steps.filter((step) => step.done)).toHaveLength(completed);
      expect(steps.slice(0, completed).every((step) => step.done)).toBe(true);
      expect(steps.filter((step) => step.current === 'step').map((step) => step.label)).toEqual([
        next,
      ]);
    },
  );

  it('AC-ACCT-09 an account at the last stage, Renew, has every step completed and no next step', async () => {
    await renderStatus('Renew');

    const steps = readSteps();
    expect(steps.every((step) => step.done)).toBe(true);
    expect(steps.some((step) => step.current !== null)).toBe(false);
  });

  it('AC-ACCT-09 names each step as completed or upcoming for a screen reader', async () => {
    await renderStatus('Bind');

    const states = screen
      .getAllByRole('listitem')
      .map((step) => [
        step.querySelector('[data-step-label]')?.textContent.trim(),
        step.querySelector('[data-step-state]')?.textContent.trim(),
      ]);
    expect(states).toEqual([
      ['Submitted', 'Completed'],
      ['Review', 'Completed'],
      ['Quote', 'Completed'],
      ['Bind', 'Completed'],
      ['Issue', 'Upcoming'],
      ['Renew', 'Upcoming'],
    ]);
  });

  it('AC-ACCT-09 follows the account to another stage', async () => {
    const { account, fixture } = await renderStatus('Review');

    account.set({ ...MARITIME_LOGISTICS, stage: 'Quote' });
    fixture.detectChanges();

    expect(readSteps().filter((step) => step.done)).toHaveLength(3);
  });
});
