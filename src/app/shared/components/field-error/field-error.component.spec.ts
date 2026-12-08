import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslateService } from '@ngx-translate/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { provideTestTranslations } from '../../../../testing';
import { FieldErrorComponent } from './field-error.component';

const MESSAGES = {
  required: 'test.fieldError.required',
  minlength: 'test.fieldError.minlength',
  pattern: 'test.fieldError.pattern',
};

@Component({
  imports: [ReactiveFormsModule, FieldErrorComponent],
  template: `
    <form [formGroup]="form" (ngSubmit)="submitted = true">
      <label for="name">{{ nameLabel }}</label>
      <input id="name" formControlName="name" [attr.aria-describedby]="error.id" />
      <app-field-error
        #error="appFieldError"
        [control]="form.controls.name"
        [messages]="messages"
      />
      <button type="submit">{{ submitLabel }}</button>
    </form>
  `,
})
class FormHost {
  readonly messages = MESSAGES;
  readonly nameLabel = 'Name';
  readonly submitLabel = 'Save';
  submitted = false;
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      // eslint-disable-next-line @typescript-eslint/unbound-method -- Validators.required never reads `this`
      validators: [Validators.required, Validators.minLength(3), Validators.pattern(/^[a-z]+$/)],
    }),
  });
}

async function renderForm() {
  const view = await render(FormHost, { providers: provideTestTranslations() });
  TestBed.inject(TranslateService).setTranslation(
    'en',
    {
      test: {
        fieldError: {
          required: 'Enter a name.',
          minlength: 'Use at least {{requiredLength}} letters.',
          pattern: 'Use lowercase letters only.',
        },
      },
    },
    true,
  );
  return { ...view, user: userEvent.setup() };
}

describe('FieldErrorComponent', () => {
  it('AC-UI-07 shows nothing before the control is touched', async () => {
    const { container } = await renderForm();

    expect(container.querySelector('app-field-error')?.textContent.trim()).toBe('');
  });

  it('AC-UI-07 shows the first known error once the control is touched', async () => {
    const { user } = await renderForm();

    await user.click(screen.getByRole('textbox'));
    await user.tab();

    expect(await screen.findByText('Enter a name.')).toBeTruthy();
  });

  it('AC-UI-07 shows the next error, with the validator values, as the value changes', async () => {
    const { user } = await renderForm();

    await user.type(screen.getByRole('textbox'), 'ab');
    await user.tab();
    expect(await screen.findByText('Use at least 3 letters.')).toBeTruthy();

    await user.type(screen.getByRole('textbox'), '1');
    expect(await screen.findByText('Use lowercase letters only.')).toBeTruthy();
  });

  it('AC-UI-07 shows an untouched control’s error when the form is submitted', async () => {
    const { user } = await renderForm();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Enter a name.')).toBeTruthy();
  });

  it('AC-UI-07 removes the message when the control becomes valid', async () => {
    const { user } = await renderForm();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Enter a name.');

    await user.type(screen.getByRole('textbox'), 'abc');

    await vi.waitFor(() => {
      expect(screen.queryByText('Enter a name.')).toBeNull();
    });
  });

  it('AC-UI-07 hides the message again when the form is reset', async () => {
    const { user, fixture } = await renderForm();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Enter a name.');

    fixture.componentInstance.form.reset();

    await vi.waitFor(() => {
      expect(screen.queryByText('Enter a name.')).toBeNull();
    });
  });

  it('AC-UI-07 exposes the id its control’s aria-describedby points at', async () => {
    const { container } = await renderForm();

    const describedBy = screen.getByRole('textbox').getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(container.querySelector('app-field-error')?.id).toBe(describedBy);
  });
});
