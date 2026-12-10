import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { fireEvent, render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';

import type { Policy } from '@api/index';
import { NetworkStatus } from '@core/network/network-status';
import { IconFiles } from '@shared/components/icon/icon-files.service';
import { provideTestTranslations } from '@testing/index';

import type { PolicyFormValue } from './models/policy-form.model';
import { PolicyFormComponent } from './policy-form.component';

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

const LABELS = [
  'Policy number',
  'Line',
  'Status',
  'Effective date',
  'Expiration date',
  'Renewal premium',
  'Expiring premium',
  'Expiring tech',
  'Renewal to tech',
  'Renewal tech',
  'Loss ratio (%)',
];

async function renderForm(policy: Policy | null = null, startOnline = true) {
  const online = signal(startOnline);
  const saved: PolicyFormValue[] = [];
  const cancelled: true[] = [];
  const view = await render(PolicyFormComponent, {
    inputs: { policy },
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
  const setOnline = async (value: boolean): Promise<void> => {
    online.set(value);
    view.fixture.detectChanges();
    await view.fixture.whenStable();
  };
  return { ...view, user, http, saved, cancelled, setOnline };
}

/** Types a value into a field and leaves it, as a person does. */
async function fill(user: ReturnType<typeof userEvent.setup>, label: string, value: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  if (value) await user.type(field, value);
  await user.tab();
}

async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

/** The text of the elements a control's `aria-describedby` names. */
function describedBy(control: HTMLElement): string {
  return (control.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent.trim() ?? '')
    .join(' ')
    .trim();
}

describe('PolicyFormComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('labels and structure', () => {
    it.each(LABELS)('AC-A11Y-04 labels the %s control', async (label) => {
      await renderForm();

      const control = screen.getByLabelText(label);

      expect(control).toBeTruthy();
    });

    it('AC-A11Y-04 gives every form control an accessible name', async () => {
      const { container } = await renderForm();

      const controls = container.querySelectorAll('input, button[role="combobox"]');

      expect(controls).toHaveLength(LABELS.length);
      for (const control of controls) {
        const named =
          control.getAttribute('aria-label') ??
          control.getAttribute('aria-labelledby') ??
          (control.id ? container.querySelector(`label[for="${control.id}"]`)?.textContent : '');
        expect(named, control.outerHTML).toBeTruthy();
      }
    });

    it('AC-UI-07 shows a validation message under every field', async () => {
      const { container } = await renderForm();

      expect(container.querySelectorAll('app-field-error')).toHaveLength(LABELS.length);
    });

    it('AC-POL-04 picks the line and the status in a select', async () => {
      const { user } = await renderForm();

      expect(screen.getByRole('combobox', { name: 'Line' })).toBeTruthy();
      await user.click(screen.getByRole('combobox', { name: 'Status' }));
      const options = (await screen.findAllByRole('option')).map((option) =>
        option.textContent.trim(),
      );
      expect(options).toEqual(['Active', 'Pending']);
    });
  });

  describe('showing a policy', () => {
    it('AC-POL-04 starts a new policy empty and Active', async () => {
      await renderForm();

      expect(screen.getByLabelText<HTMLInputElement>('Policy number').value).toBe('');
      expect(screen.getByRole('combobox', { name: 'Status' }).textContent).toContain('Active');
      expect(screen.getByRole('combobox', { name: 'Line' }).textContent.trim()).toBe(
        'Select a line',
      );
    });

    it('AC-POL-04 shows the policy it is given', async () => {
      await renderForm(EXISTING);

      expect(screen.getByLabelText<HTMLInputElement>('Policy number').value).toBe('17030212');
      expect(screen.getByRole('combobox', { name: 'Line' }).textContent).toContain('Marine Cargo');
      expect(screen.getByLabelText<HTMLInputElement>('Effective date').value).toBe('2026-06-30');
      expect(screen.getByLabelText<HTMLInputElement>('Renewal premium').value).toBe('625000');
      expect(screen.getByLabelText<HTMLInputElement>('Loss ratio (%)').value).toBe('22');
    });
  });

  describe('inline messages', () => {
    it('AC-POL-06 shows no message and no invalid mark before a field is touched', async () => {
      const { container } = await renderForm();

      expect(screen.getByLabelText('Policy number').getAttribute('aria-invalid')).toBeNull();
      expect(describedBy(screen.getByLabelText('Policy number'))).toBe('');
      expect(container.querySelector('[aria-invalid="true"]')).toBeNull();
    });

    it('AC-POL-06 shows the message of a touched invalid field, linked by aria-describedby', async () => {
      const { user } = await renderForm();

      await user.click(screen.getByLabelText('Policy number'));
      await user.tab();

      const field = screen.getByLabelText('Policy number');
      expect(await screen.findByText('Enter a policy number.')).toBeTruthy();
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(describedBy(field)).toBe('Enter a policy number.');
    });

    it('AC-POL-06 shows every invalid field’s message after a submit attempt', async () => {
      const { user, saved, container } = await renderForm();

      // Save looks disabled while the form is invalid, yet pressing it is a submit attempt.
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(await screen.findByText('Enter a policy number.')).toBeTruthy();
      expect(screen.getByText('Choose a line.')).toBeTruthy();
      expect(screen.getByText('Enter the renewal premium.')).toBeTruthy();
      expect(screen.getByLabelText('Policy number').getAttribute('aria-invalid')).toBe('true');
      expect(screen.getByRole('combobox', { name: 'Line' }).getAttribute('aria-invalid')).toBe(
        'true',
      );
      expect(screen.getByLabelText('Renewal premium').getAttribute('aria-invalid')).toBe('true');
      expect(container.querySelectorAll('[aria-invalid="true"]')).toHaveLength(3);
      expect(saved).toEqual([]);
    });

    it('AC-POL-06 clears the message and the invalid mark when the field is fixed', async () => {
      const { user } = await renderForm();
      await user.click(screen.getByRole('button', { name: 'Save' }));
      await screen.findByText('Enter a policy number.');

      await user.type(screen.getByLabelText('Policy number'), 'PL-1');

      await vi.waitFor(() => {
        expect(screen.queryByText('Enter a policy number.')).toBeNull();
        expect(screen.getByLabelText('Policy number').getAttribute('aria-invalid')).toBeNull();
      });
    });

    it('AC-POL-04 asks for 4 to 20 capitals, digits or hyphens in the policy number', async () => {
      const { user } = await renderForm();

      await fill(user, 'Policy number', 'abc');

      expect(
        await screen.findByText('Use 4 to 20 capital letters, digits or hyphens.'),
      ).toBeTruthy();
    });

    it('AC-POL-04 rejects a negative amount and a loss ratio above 100', async () => {
      const { user } = await renderForm();

      await fill(user, 'Expiring premium', '-5');
      await fill(user, 'Loss ratio (%)', '101');

      const expiring = screen.getByLabelText('Expiring premium');
      const loss = screen.getByLabelText('Loss ratio (%)');
      await vi.waitFor(() => {
        expect(describedBy(expiring)).toBe('Enter 0 or more.');
        expect(describedBy(loss)).toBe('Enter 100 or less.');
      });
      expect(expiring.getAttribute('aria-invalid')).toBe('true');
      expect(loss.getAttribute('aria-invalid')).toBe('true');
    });

    it('AC-POL-04 asks for an expiration after the effective date', async () => {
      const { user } = await renderForm();

      fireEvent.input(screen.getByLabelText('Effective date'), { target: { value: '2026-06-30' } });
      fireEvent.input(screen.getByLabelText('Expiration date'), {
        target: { value: '2026-06-01' },
      });
      await user.click(screen.getByLabelText('Expiration date'));
      await user.tab();

      const expiration = screen.getByLabelText('Expiration date');
      await vi.waitFor(() => {
        expect(describedBy(expiration)).toBe('Expiration must be after the effective date.');
      });
      expect(expiration.getAttribute('aria-invalid')).toBe('true');
    });
  });

  describe('the policy number check', () => {
    it('AC-POL-05 asks the Mock API 300 ms after the last keystroke, excluding the policy being edited', async () => {
      const { user, http } = await renderForm(EXISTING);

      await user.clear(screen.getByLabelText('Policy number'));
      await user.type(screen.getByLabelText('Policy number'), 'PL-2025-0001');
      http.expectNone(() => true);

      vi.advanceTimersByTime(300);

      const request = http.expectOne((req) => req.url === '/api/policies/check-unique');
      expect(request.request.params.get('policyNo')).toBe('PL-2025-0001');
      expect(request.request.params.get('excludeId')).toBe('7');
      request.flush({ unique: true });
    });

    it('AC-POL-05 does not check the number the edited policy already has', async () => {
      const { http, fixture } = await renderForm(EXISTING);

      vi.advanceTimersByTime(300);
      fixture.detectChanges();

      http.expectNone(() => true);
      expect(screen.queryByText('Checking…')).toBeNull();
    });

    it('AC-POL-05 shows "Checking…" while the check is pending, and removes it when it answers', async () => {
      const { user, http, fixture } = await renderForm();
      await user.type(screen.getByLabelText('Policy number'), 'PL-2025-0001');

      expect(screen.getByText('Checking…')).toBeTruthy();
      expect(describedBy(screen.getByLabelText('Policy number'))).toContain('Checking…');

      vi.advanceTimersByTime(300);
      http.expectOne((req) => req.url === '/api/policies/check-unique').flush({ unique: true });
      fixture.detectChanges();

      await vi.waitFor(() => {
        expect(screen.queryByText('Checking…')).toBeNull();
      });
    });

    it('AC-POL-05 shows "This policy number is already in use" when the number is taken', async () => {
      const { user, http, fixture } = await renderForm();
      await user.type(screen.getByLabelText('Policy number'), 'PL-2025-0001');
      vi.advanceTimersByTime(300);
      http.expectOne((req) => req.url === '/api/policies/check-unique').flush({ unique: false });
      fixture.detectChanges();
      await user.tab();

      expect(await screen.findByText('This policy number is already in use')).toBeTruthy();
      expect(screen.getByLabelText('Policy number').getAttribute('aria-invalid')).toBe('true');
    });

    it('AC-POL-05 cancels the previous check when the number changes again', async () => {
      const { user, http } = await renderForm();
      await user.type(screen.getByLabelText('Policy number'), 'PL-2025-0001');
      vi.advanceTimersByTime(300);
      const first = http.expectOne((req) => req.url === '/api/policies/check-unique');

      await user.type(screen.getByLabelText('Policy number'), '2');

      expect(first.cancelled).toBe(true);
    });

    it('AC-POL-05 asks nothing for a number that fails the sync rules', async () => {
      const { user, http } = await renderForm();

      await user.type(screen.getByLabelText('Policy number'), 'abc');
      vi.advanceTimersByTime(300);

      http.expectNone(() => true);
    });
  });

  describe('Save and Cancel', () => {
    async function fillValidForm(
      view: Awaited<ReturnType<typeof renderForm>>,
      { answer }: { answer: boolean } = { answer: true },
    ) {
      const { user, http, fixture } = view;
      await fill(user, 'Policy number', 'PL-2025-0001');
      vi.advanceTimersByTime(300);
      http.expectOne((req) => req.url === '/api/policies/check-unique').flush({ unique: answer });
      fixture.detectChanges();
      await choose(user, 'Line', 'Property');
      await fill(user, 'Renewal premium', '1500');
    }

    it('AC-POL-04 emits the form’s value on Save', async () => {
      const view = await renderForm();
      await fillValidForm(view);

      await view.user.click(screen.getByRole('button', { name: 'Save' }));

      expect(view.saved).toEqual([
        {
          policyNo: 'PL-2025-0001',
          lob: 'Property',
          status: 'Active',
          effective: null,
          expiration: null,
          premium: 1500,
          expiringPremium: 0,
          expiringTech: 0,
          renewalToTech: 0,
          renewalTech: 0,
          lossRatio: null,
        },
      ]);
    });

    it('AC-POL-04 emits the edited policy’s fields with the changes', async () => {
      const view = await renderForm(EXISTING);
      await fill(view.user, 'Renewal premium', '700000');
      await choose(view.user, 'Status', 'Pending');

      await view.user.click(screen.getByRole('button', { name: 'Save' }));

      expect(view.saved).toHaveLength(1);
      expect(view.saved[0]).toMatchObject({
        policyNo: '17030212',
        lob: 'Marine Cargo',
        status: 'Pending',
        effective: '2026-06-30',
        expiration: '2027-06-30',
        premium: 700000,
        lossRatio: 22,
      });
    });

    it('AC-POL-05 does not emit while the policy number is taken', async () => {
      const view = await renderForm();
      await fillValidForm(view, { answer: false });

      await view.user.click(screen.getByRole('button', { name: 'Save' }));

      expect(view.saved).toEqual([]);
      expect(await screen.findByText('This policy number is already in use')).toBeTruthy();
    });

    it('AC-POL-05 does not emit while the policy number is still being checked', async () => {
      const view = await renderForm();
      await fill(view.user, 'Policy number', 'PL-2025-0001');
      await choose(view.user, 'Line', 'Property');
      await fill(view.user, 'Renewal premium', '1500');

      await view.user.click(screen.getByRole('button', { name: 'Save' }));

      expect(view.saved).toEqual([]);
    });

    it('AC-POL-04 emits a cancel event on Cancel, without validating', async () => {
      const view = await renderForm();

      await view.user.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(view.cancelled).toEqual([true]);
      expect(view.saved).toEqual([]);
      expect(within(document.body).queryByText('Enter a policy number.')).toBeNull();
    });
  });

  describe('saving', () => {
    const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Sav/ });
    /** Save is unavailable: marked disabled to assistive technology, or natively disabled. */
    const unavailable = () =>
      saveButton().disabled || saveButton().getAttribute('aria-disabled') === 'true';

    it('AC-POL-07 marks Save disabled while the form is invalid, yet leaves it pressable so a press shows what is missing', async () => {
      const { user, saved } = await renderForm();

      expect(saveButton().getAttribute('aria-disabled')).toBe('true');
      expect(saveButton().disabled).toBe(false);
      await fill(user, 'Policy number', 'PL-2025-0001');
      expect(saveButton().getAttribute('aria-disabled')).toBe('true');
      await user.click(saveButton());
      expect(saved).toEqual([]);
      expect(await screen.findByText('Choose a line.')).toBeTruthy();
    });

    it('AC-POL-07 disables Save while the policy number is being checked, and enables it once the form is valid', async () => {
      const view = await renderForm();
      await fill(view.user, 'Policy number', 'PL-2025-0001');
      await choose(view.user, 'Line', 'Property');
      await fill(view.user, 'Renewal premium', '1500');

      expect(unavailable()).toBe(true);
      expect(saveButton().disabled).toBe(true);
      vi.advanceTimersByTime(300);
      view.http
        .expectOne((req) => req.url === '/api/policies/check-unique')
        .flush({ unique: true });
      view.fixture.detectChanges();

      await vi.waitFor(() => {
        expect(unavailable()).toBe(false);
      });
    });

    it('AC-POL-07 shows a loading state on Save, and disables it and Cancel, while the policy is saving', async () => {
      const view = await renderForm(EXISTING);
      expect(unavailable()).toBe(false);

      view.fixture.componentRef.setInput('saving', true);
      view.fixture.detectChanges();

      expect(saveButton().disabled).toBe(true);
      expect(saveButton().getAttribute('aria-busy')).toBe('true');
      expect(saveButton().textContent.trim()).toBe('Saving…');
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).disabled).toBe(true);
    });

    it('AC-POL-08 marks the policy number as taken once the server has refused it', async () => {
      const view = await renderForm(EXISTING);

      view.fixture.componentInstance.markPolicyNumberTaken();
      view.fixture.detectChanges();

      const field = screen.getByLabelText('Policy number');
      expect(await screen.findByText('This policy number is already in use')).toBeTruthy();
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(describedBy(field)).toBe('This policy number is already in use');
      expect(unavailable()).toBe(true);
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

    it('AC-PWA-11 a form that is open when the connection drops stays open with Save disabled, and Save works again online', async () => {
      const { user, saved, setOnline } = await renderForm(EXISTING);
      expect(saveButton().getAttribute('aria-disabled')).toBeNull();

      await setOnline(false);
      expect(screen.getByLabelText('Policy number')).toBeTruthy();
      expect(saveButton().getAttribute('aria-disabled')).toBe('true');
      await user.click(saveButton());
      expect(saved).toEqual([]);

      await setOnline(true);
      expect(saveButton().getAttribute('aria-disabled')).toBeNull();
      await user.click(saveButton());
      expect(saved).toHaveLength(1);
    });

    it('AC-PWA-11 AC-POL-07 back online, Save of an invalid form is still marked disabled', async () => {
      const { setOnline } = await renderForm(null);

      await setOnline(false);
      await setOnline(true);

      expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    });
  });
});
