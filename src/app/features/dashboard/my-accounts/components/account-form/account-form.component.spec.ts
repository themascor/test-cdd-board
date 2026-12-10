import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { fireEvent, render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';

import type { Account, AccountOptions } from '@api/index';
import { NetworkStatus } from '@core/network/network-status';
import { IconFiles } from '@shared/components/icon/icon-files.service';
import { provideTestTranslations } from '@testing/index';

import { AccountFormComponent } from './account-form.component';
import type { AccountFormValue } from './models/account-form.model';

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
  renewalDate: '2020-01-31',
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

const TEXT_LABELS = [
  'Account name',
  'Account number',
  'Renewal date',
  'Premium',
  'Rated premium',
  'Loss ratio (%)',
  'Triage',
  'Address line 1',
  'Address line 2',
];
const SELECT_LABELS = [
  'Segment',
  'Line',
  'Broker',
  'Underwriter',
  'Status',
  'Appetite',
  'Winnability',
  'Stage',
];
const FIELD_COUNT = TEXT_LABELS.length + SELECT_LABELS.length;

async function renderForm(account: Account | null = null, startOnline = true) {
  const online = signal(startOnline);
  const saved: AccountFormValue[] = [];
  const cancelled: true[] = [];
  const view = await render(AccountFormComponent, {
    inputs: { account },
    on: {
      saved: (value) => saved.push(value),
      cancelled: () => cancelled.push(true),
    },
    providers: [
      provideTestTranslations(),
      { provide: NetworkStatus, useValue: { online: online.asReadonly() } },
      provideHttpClient(),
      provideHttpClientTesting(),
      // The select's chevron is an icon; its file is not under test.
      { provide: IconFiles, useValue: { load: () => of('<svg></svg>') } },
    ],
  });
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/accountOptions').flush(OPTIONS);
  await view.fixture.whenStable();
  const setOnline = async (value: boolean): Promise<void> => {
    online.set(value);
    view.fixture.detectChanges();
    await view.fixture.whenStable();
  };
  return { ...view, user, http, saved, cancelled, setOnline };
}

type View = Awaited<ReturnType<typeof renderForm>>;
type User = View['user'];

/** Types a value into a field and leaves it, as a person does. */
async function fill(user: User, label: string, value: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  if (value) await user.type(field, value);
  await user.tab();
}

async function choose(user: User, label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

async function optionsOf(user: User, label: string): Promise<string[]> {
  await user.click(screen.getByRole('combobox', { name: label }));
  const options = (await screen.findAllByRole('option')).map((option) => option.textContent.trim());
  await user.keyboard('{Escape}');
  return options;
}

/** The text of the elements a control's `aria-describedby` names. */
function describedBy(control: HTMLElement): string {
  return (control.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent.trim() ?? '')
    .join(' ')
    .trim();
}

describe('AccountFormComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('fields', () => {
    it.each(TEXT_LABELS)('AC-MANAGE-08 labels the %s input', async (label) => {
      await renderForm();

      expect(screen.getByLabelText(label)).toBeTruthy();
    });

    it.each(SELECT_LABELS)('AC-MANAGE-06 labels the %s select', async (label) => {
      await renderForm();

      expect(screen.getByRole('combobox', { name: label })).toBeTruthy();
    });

    it('AC-MANAGE-08 shows a message slot under every field', async () => {
      const { container } = await renderForm();

      expect(container.querySelectorAll('app-field-error')).toHaveLength(FIELD_COUNT);
    });

    it('AC-MANAGE-06 makes every select the shared custom select', async () => {
      const { container } = await renderForm();

      expect(container.querySelectorAll('app-select')).toHaveLength(SELECT_LABELS.length);
      expect(container.querySelector('select')).toBeNull();
    });

    it('AC-MANAGE-06 takes the segments, lines, brokers, underwriters and stages from GET /accountOptions', async () => {
      const { user } = await renderForm();

      expect(await optionsOf(user, 'Segment')).toEqual(OPTIONS.segments);
      expect(await optionsOf(user, 'Line')).toEqual(OPTIONS.lines);
      expect(await optionsOf(user, 'Broker')).toEqual(OPTIONS.brokers);
      expect(await optionsOf(user, 'Underwriter')).toEqual(OPTIONS.underwriters);
      expect(await optionsOf(user, 'Stage')).toEqual(OPTIONS.stages);
    });

    it('AC-MANAGE-06 takes the status, appetite and winnability from the form’s configuration', async () => {
      const { user } = await renderForm();

      expect(await optionsOf(user, 'Status')).toEqual(['Active', 'Under review']);
      expect(await optionsOf(user, 'Appetite')).toEqual(['High', 'Medium', 'Cautious']);
      expect(await optionsOf(user, 'Winnability')).toEqual([
        'Very Strong',
        'Strong',
        'Medium',
        'Weak',
      ]);
    });

    it('AC-MANAGE-06 defaults the stage to Submitted on add, and the other selects to a prompt', async () => {
      await renderForm();

      expect(screen.getByRole('combobox', { name: 'Stage' }).textContent).toContain('Submitted');
      expect(screen.getByRole('combobox', { name: 'Segment' }).textContent.trim()).toBe(
        'Select a segment',
      );
      expect(screen.getByLabelText<HTMLInputElement>('Account name').value).toBe('');
    });

    it('AC-MANAGE-05 shows the account it is given', async () => {
      await renderForm(EXISTING);

      expect(screen.getByLabelText<HTMLInputElement>('Account name').value).toBe('Acme Corp');
      expect(screen.getByLabelText<HTMLInputElement>('Account number').value).toBe('12345');
      expect(screen.getByRole('combobox', { name: 'Segment' }).textContent).toContain('Mid-Market');
      expect(screen.getByRole('combobox', { name: 'Status' }).textContent).toContain(
        'Under review',
      );
      expect(screen.getByRole('combobox', { name: 'Appetite' }).textContent).toContain('Cautious');
      expect(screen.getByRole('combobox', { name: 'Stage' }).textContent).toContain('Quote');
      expect(screen.getByLabelText<HTMLInputElement>('Renewal date').value).toBe('2020-01-31');
      expect(screen.getByLabelText<HTMLInputElement>('Premium').value).toBe('125000');
      expect(screen.getByLabelText<HTMLInputElement>('Loss ratio (%)').value).toBe('22.5');
      expect(screen.getByLabelText<HTMLInputElement>('Address line 2').value).toBe('Springfield');
    });
  });

  describe('inline messages', () => {
    it('AC-MANAGE-08 shows no message and no invalid mark before a field is touched', async () => {
      const { container } = await renderForm();

      expect(screen.getByLabelText('Account name').getAttribute('aria-invalid')).toBeNull();
      expect(describedBy(screen.getByLabelText('Account name'))).toBe('');
      expect(container.querySelector('[aria-invalid="true"]')).toBeNull();
    });

    it('AC-MANAGE-08 shows the message of a touched invalid field, linked by aria-describedby', async () => {
      const { user } = await renderForm();

      await user.click(screen.getByLabelText('Account name'));
      await user.tab();

      const field = screen.getByLabelText('Account name');
      expect(await screen.findByText('Enter the account name.')).toBeTruthy();
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(describedBy(field)).toBe('Enter the account name.');
    });

    it('AC-MANAGE-08 shows every invalid field’s message after a submit attempt', async () => {
      const { user, saved, container } = await renderForm();

      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(await screen.findByText('Enter the account name.')).toBeTruthy();
      expect(screen.getByText('Enter the account number.')).toBeTruthy();
      expect(screen.getByText('Choose a segment.')).toBeTruthy();
      expect(screen.getByText('Enter the premium.')).toBeTruthy();
      expect(screen.getByText('Enter the triage score.')).toBeTruthy();
      expect(screen.getByRole('combobox', { name: 'Segment' }).getAttribute('aria-invalid')).toBe(
        'true',
      );
      // Every required field but the stage, which starts as Submitted.
      expect(container.querySelectorAll('[aria-invalid="true"]')).toHaveLength(14);
      expect(saved).toEqual([]);
    });

    it('AC-MANAGE-08 clears the message and the invalid mark when the field is fixed', async () => {
      const { user } = await renderForm();
      await user.click(screen.getByRole('button', { name: 'Save' }));
      await screen.findByText('Enter the account name.');

      await user.type(screen.getByLabelText('Account name'), 'Acme');

      await vi.waitFor(() => {
        expect(screen.queryByText('Enter the account name.')).toBeNull();
        expect(screen.getByLabelText('Account name').getAttribute('aria-invalid')).toBeNull();
      });
    });

    it.each([
      ['Account name', 'A', 'Use 2 to 100 characters.'],
      ['Account number', '12', 'Use exactly 5 digits.'],
      ['Premium', '1500.5', 'Enter whole dollars.'],
      ['Premium', '-3', 'Enter 0 or more.'],
      ['Premium', '10000000001', 'Enter an amount up to 10,000,000,000.'],
      ['Rated premium', '2.5', 'Enter whole dollars.'],
      ['Loss ratio (%)', '12.34', 'Use at most one decimal place.'],
      ['Loss ratio (%)', '101', 'Enter 100 or less.'],
      ['Triage', '1000', 'Enter 999 or less.'],
      ['Triage', '4.5', 'Enter a whole number.'],
      ['Address line 1', 'x'.repeat(101), 'Use 100 characters or fewer.'],
    ])('AC-MANAGE-05 shows a message for %s = %s', async (label, value, message) => {
      const { user } = await renderForm();

      await fill(user, label, value);

      const field = screen.getByLabelText(label);
      await vi.waitFor(() => {
        expect(describedBy(field)).toBe(message);
      });
      expect(field.getAttribute('aria-invalid')).toBe('true');
    });

    it('AC-MANAGE-05 asks for a renewal date that is not before today on add', async () => {
      const { user } = await renderForm();

      fireEvent.input(screen.getByLabelText('Renewal date'), { target: { value: '2000-01-01' } });
      await user.click(screen.getByLabelText('Renewal date'));
      await user.tab();

      await vi.waitFor(() => {
        expect(describedBy(screen.getByLabelText('Renewal date'))).toBe(
          'The renewal date can’t be before today.',
        );
      });
    });

    it('AC-MANAGE-05 accepts a renewal date before today on edit', async () => {
      const { user } = await renderForm(EXISTING);

      await user.click(screen.getByLabelText('Renewal date'));
      await user.tab();

      expect(screen.getByLabelText('Renewal date').getAttribute('aria-invalid')).toBeNull();
      expect(describedBy(screen.getByLabelText('Renewal date'))).toBe('');
    });
  });
  describe('the account number check', () => {
    const checkUrl = (req: { url: string }) => req.url === '/api/accounts/check-unique';

    it('AC-MANAGE-07 asks the Mock API 300 ms after the last keystroke, with no excludeId on add', async () => {
      const { user, http } = await renderForm();

      await user.type(screen.getByLabelText('Account number'), '54321');
      http.expectNone(checkUrl);

      vi.advanceTimersByTime(300);

      const request = http.expectOne(checkUrl);
      expect(request.request.params.get('accountNumber')).toBe('54321');
      expect(request.request.params.has('excludeId')).toBe(false);
      request.flush({ unique: true });
    });

    it('AC-MANAGE-07 excludes the account being edited from the check', async () => {
      const { user, http } = await renderForm(EXISTING);

      await user.clear(screen.getByLabelText('Account number'));
      await user.type(screen.getByLabelText('Account number'), '54321');
      vi.advanceTimersByTime(300);

      const request = http.expectOne(checkUrl);
      expect(request.request.params.get('excludeId')).toBe('7');
      request.flush({ unique: true });
    });

    it('AC-MANAGE-07 does not check the number the edited account already has', async () => {
      const { http, fixture } = await renderForm(EXISTING);

      vi.advanceTimersByTime(300);
      fixture.detectChanges();

      http.expectNone(checkUrl);
      expect(screen.queryByText('Checking…')).toBeNull();
    });

    it('AC-MANAGE-07 shows "Checking…" while the check is pending, and removes it when it answers', async () => {
      const { user, http, fixture } = await renderForm();
      await user.type(screen.getByLabelText('Account number'), '54321');

      expect(screen.getByText('Checking…')).toBeTruthy();
      expect(describedBy(screen.getByLabelText('Account number'))).toContain('Checking…');

      vi.advanceTimersByTime(300);
      http.expectOne(checkUrl).flush({ unique: true });
      fixture.detectChanges();

      await vi.waitFor(() => {
        expect(screen.queryByText('Checking…')).toBeNull();
      });
    });

    it('AC-MANAGE-07 shows "This account number is already in use" when the number is taken', async () => {
      const { user, http, fixture } = await renderForm();
      await user.type(screen.getByLabelText('Account number'), '54321');
      vi.advanceTimersByTime(300);
      http.expectOne(checkUrl).flush({ unique: false });
      fixture.detectChanges();
      await user.tab();

      expect(await screen.findByText('This account number is already in use')).toBeTruthy();
      expect(screen.getByLabelText('Account number').getAttribute('aria-invalid')).toBe('true');
    });

    it('AC-MANAGE-07 cancels the previous check when the number changes again', async () => {
      const { user, http } = await renderForm();
      await user.type(screen.getByLabelText('Account number'), '54321');
      vi.advanceTimersByTime(300);
      const first = http.expectOne(checkUrl);

      await user.clear(screen.getByLabelText('Account number'));
      await user.type(screen.getByLabelText('Account number'), '54322');

      expect(first.cancelled).toBe(true);
    });

    it('AC-MANAGE-07 asks nothing for a number that is not 5 digits', async () => {
      const { user, http } = await renderForm();

      await user.type(screen.getByLabelText('Account number'), '543');
      vi.advanceTimersByTime(300);

      http.expectNone(checkUrl);
    });
  });

  describe('Save and Cancel', () => {
    const checkUrl = (req: { url: string }) => req.url === '/api/accounts/check-unique';

    async function fillValidForm(view: View, { unique }: { unique: boolean } = { unique: true }) {
      const { user, http, fixture } = view;
      await fill(user, 'Account name', '  Acme Corp ');
      await fill(user, 'Account number', '54321');
      vi.advanceTimersByTime(300);
      http.expectOne(checkUrl).flush({ unique });
      fixture.detectChanges();
      await choose(user, 'Segment', 'Mid-Market');
      await choose(user, 'Line', 'Property');
      await choose(user, 'Broker', 'Marsh');
      await choose(user, 'Underwriter', 'Dana Lee');
      await choose(user, 'Status', 'Active');
      await choose(user, 'Appetite', 'High');
      await choose(user, 'Winnability', 'Strong');
      fireEvent.input(screen.getByLabelText('Renewal date'), { target: { value: '2099-01-31' } });
      await fill(user, 'Premium', '125000');
      await fill(user, 'Triage', '42');
      await fill(user, 'Address line 1', '1 Main St');
      await fill(user, 'Address line 2', 'Springfield');
    }

    it('AC-MANAGE-05 emits the form’s value on Save, with the name trimmed and the optional fields null', async () => {
      const view = await renderForm();
      await fillValidForm(view);

      await view.user.click(screen.getByRole('button', { name: 'Save' }));

      expect(view.saved).toEqual([
        {
          name: 'Acme Corp',
          accountNumber: '54321',
          segment: 'Mid-Market',
          line: 'Property',
          broker: 'Marsh',
          underwriter: 'Dana Lee',
          status: 'Active',
          appetite: 'High',
          winnability: 'Strong',
          stage: 'Submitted',
          renewalDate: '2099-01-31',
          premium: 125000,
          ratedPremium: null,
          lossRatio: null,
          triage: 42,
          address: { line1: '1 Main St', line2: 'Springfield' },
        },
      ]);
    });

    it('AC-MANAGE-05 emits the edited account’s fields with the changes', async () => {
      const view = await renderForm(EXISTING);
      await fill(view.user, 'Premium', '200000');
      await choose(view.user, 'Stage', 'Bind');

      await view.user.click(screen.getByRole('button', { name: 'Save' }));

      expect(view.saved).toHaveLength(1);
      expect(view.saved[0]).toMatchObject({
        name: 'Acme Corp',
        accountNumber: '12345',
        stage: 'Bind',
        premium: 200000,
        ratedPremium: 130000,
        lossRatio: 22.5,
        renewalDate: '2020-01-31',
      });
    });

    it('AC-MANAGE-07 does not emit while the account number is taken', async () => {
      const view = await renderForm();
      await fillValidForm(view, { unique: false });

      await view.user.click(screen.getByRole('button', { name: 'Save' }));

      expect(view.saved).toEqual([]);
      expect(await screen.findByText('This account number is already in use')).toBeTruthy();
    });

    it('AC-MANAGE-07 does not emit while the account number is still being checked', async () => {
      const view = await renderForm();
      await fillValidForm(view);
      await fill(view.user, 'Account number', '54322');

      await view.user.click(screen.getByRole('button', { name: 'Save' }));

      expect(view.saved).toEqual([]);
    });

    it('AC-MANAGE-05 does not emit an invalid form', async () => {
      const view = await renderForm();
      await fillValidForm(view);
      await fill(view.user, 'Triage', '1000');

      await view.user.click(screen.getByRole('button', { name: 'Save' }));

      expect(view.saved).toEqual([]);
    });

    it('AC-MANAGE-05 emits a cancel event on Cancel, without validating', async () => {
      const view = await renderForm();

      await view.user.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(view.cancelled).toEqual([true]);
      expect(view.saved).toEqual([]);
      expect(screen.queryByText('Enter the account name.')).toBeNull();
    });
  });
  describe('saving', () => {
    const checkUrl = (req: { url: string }) => req.url === '/api/accounts/check-unique';
    const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Sav/ });

    it('AC-MANAGE-09 marks Save disabled while the form is invalid, yet leaves it pressable so a press shows what is missing', async () => {
      const { user, saved } = await renderForm();

      expect(saveButton().getAttribute('aria-disabled')).toBe('true');
      expect(saveButton().disabled).toBe(false);
      await user.click(saveButton());

      expect(saved).toEqual([]);
      expect(await screen.findByText('Enter the account name.')).toBeTruthy();
    });

    it('AC-MANAGE-09 leaves Save enabled for a valid form', async () => {
      await renderForm(EXISTING);

      expect(saveButton().getAttribute('aria-disabled')).toBeNull();
      expect(saveButton().disabled).toBe(false);
    });

    it('AC-MANAGE-09 disables Save while the account number is being checked', async () => {
      const { user, http, fixture } = await renderForm(EXISTING);

      await fill(user, 'Account number', '54321');
      expect(saveButton().disabled).toBe(true);
      vi.advanceTimersByTime(300);
      http.expectOne(checkUrl).flush({ unique: true });
      fixture.detectChanges();

      await vi.waitFor(() => {
        expect(saveButton().disabled).toBe(false);
      });
    });

    it('AC-MANAGE-09 shows a loading state on Save, and disables it and Cancel, while the account is saving', async () => {
      const view = await renderForm(EXISTING);

      view.fixture.componentRef.setInput('saving', true);
      view.fixture.detectChanges();

      expect(saveButton().disabled).toBe(true);
      expect(saveButton().getAttribute('aria-busy')).toBe('true');
      expect(saveButton().textContent.trim()).toBe('Saving…');
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).disabled).toBe(true);
    });

    it('AC-MANAGE-09 marks the account number as taken once the server has refused it', async () => {
      const view = await renderForm(EXISTING);

      view.fixture.componentInstance.markAccountNumberTaken();
      view.fixture.detectChanges();

      const field = screen.getByLabelText('Account number');
      expect(await screen.findByText('This account number is already in use')).toBeTruthy();
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(describedBy(field)).toBe('This account number is already in use');
    });

    it('AC-MANAGE-09 lets the person fix a number the server refused', async () => {
      const view = await renderForm(EXISTING);
      view.fixture.componentInstance.markAccountNumberTaken();
      view.fixture.detectChanges();

      await fill(view.user, 'Account number', '54321');
      vi.advanceTimersByTime(300);
      view.http.expectOne(checkUrl).flush({ unique: true });
      view.fixture.detectChanges();

      await vi.waitFor(() => {
        expect(screen.queryByText('This account number is already in use')).toBeNull();
      });
      expect(saveButton().getAttribute('aria-disabled')).toBeNull();
    });

    it('AC-MANAGE-09 marks the controls of the fields the server refused, an address line by its dotted name', async () => {
      const view = await renderForm(EXISTING);

      view.fixture.componentInstance.markRefusedFields({
        premium: 'Premium must be whole dollars',
        'address.line1': 'Address lines are required',
        unknownField: 'ignored',
      });
      view.fixture.detectChanges();

      expect(screen.getByLabelText('Premium', { exact: true }).getAttribute('aria-invalid')).toBe(
        'true',
      );
      expect(screen.getByLabelText('Address line 1').getAttribute('aria-invalid')).toBe('true');
      expect(screen.getByLabelText('Address line 2').getAttribute('aria-invalid')).toBeNull();
      expect(describedBy(screen.getByLabelText('Premium', { exact: true }))).toBe(
        'Check this value.',
      );
    });

    it('AC-MANAGE-09 AC-A11Y-08 announces the message of a failed save as an alert, and shows none without one', async () => {
      const view = await renderForm(EXISTING);
      expect(screen.queryByRole('alert')).toBeNull();

      view.fixture.componentRef.setInput(
        'saveError',
        'dashboard.myAccounts.accountForm.saveErrors.changedElsewhere',
      );
      view.fixture.detectChanges();

      expect(screen.getByRole('alert').textContent.trim()).toBe(
        'This account was changed elsewhere. Reload to see the latest.',
      );
    });
  });

  describe('offline', () => {
    const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Sav/ });

    afterEach(() => {
      document.body.querySelector('.cdk-overlay-container')?.replaceChildren();
    });

    it('AC-PWA-11 offline Save of a valid form is aria-disabled and focusable, sends nothing and shows the tooltip', async () => {
      const { user, saved } = await renderForm(EXISTING, false);

      expect(saveButton().getAttribute('aria-disabled')).toBe('true');
      expect(saveButton().disabled).toBe(false);
      await user.click(saveButton());
      expect(saved).toEqual([]);

      saveButton().focus();
      const tooltip = await screen.findByRole('tooltip');
      expect(tooltip.textContent.trim()).toBe("You're offline. Reconnect to make changes.");
      expect(saveButton().getAttribute('aria-describedby')).toBe(tooltip.id);
    });

    it('AC-PWA-11 offline Enter in a field submits nothing', async () => {
      const { user, saved } = await renderForm(EXISTING, false);

      await user.type(screen.getByLabelText('Account name'), '{Enter}');

      expect(saved).toEqual([]);
    });

    it('AC-PWA-11 a form that is open when the connection drops stays open with Save disabled, and Save works again online', async () => {
      const { user, saved, setOnline } = await renderForm(EXISTING);
      expect(saveButton().getAttribute('aria-disabled')).toBeNull();

      await setOnline(false);
      expect(screen.getByLabelText('Account name')).toBeTruthy();
      expect(saveButton().getAttribute('aria-disabled')).toBe('true');
      await user.click(saveButton());
      expect(saved).toEqual([]);

      await setOnline(true);
      expect(saveButton().getAttribute('aria-disabled')).toBeNull();
      await user.click(saveButton());
      expect(saved).toHaveLength(1);
    });

    it('AC-PWA-11 AC-MANAGE-09 back online, Save of an invalid form is still marked disabled', async () => {
      const { setOnline } = await renderForm(null);
      expect(saveButton().getAttribute('aria-disabled')).toBe('true');

      await setOnline(false);
      await setOnline(true);

      expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    });
  });
});
