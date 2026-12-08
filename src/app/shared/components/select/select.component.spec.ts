import { Component } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';

import { IconFiles } from '../icon/icon-files.service';

import { SelectComponent } from './select.component';
import { SelectOption } from './select.model';

const STATUSES: readonly SelectOption<string>[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'review', label: 'Under review' },
];

@Component({
  imports: [ReactiveFormsModule, SelectComponent],
  template: `<app-select [formControl]="status" [options]="options" label="Status" />`,
})
class ReactiveHost {
  readonly options = STATUSES;
  readonly status = new FormControl<string | null>('active');
}

@Component({
  imports: [FormsModule, SelectComponent],
  template: `<app-select [(ngModel)]="status" [options]="options" label="Status" />`,
})
class TemplateDrivenHost {
  readonly options = STATUSES;
  status: string | null = 'active';
}

// The chevron is an icon; its file is not under test, so it loads as an empty svg.
const providers = [{ provide: IconFiles, useValue: { load: () => of('<svg></svg>') } }];

describe('SelectComponent in a Reactive Form', () => {
  it('AC-POL-09 shows the label of the value the control holds', async () => {
    await render(ReactiveHost, { providers });

    expect(screen.getByRole('combobox', { name: 'Status' }).textContent).toContain('Active');
  });

  it('AC-POL-09 writes the chosen option back to the control and marks it touched', async () => {
    const { fixture } = await render(ReactiveHost, { providers });
    const user = userEvent.setup();
    const control = fixture.componentInstance.status;

    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'Under review' }));

    expect(control.value).toBe('review');
    expect(control.touched).toBe(true);
    expect(screen.getByRole('combobox', { name: 'Status' }).textContent).toContain('Under review');
  });

  it('AC-POL-09 follows the control when it is set or disabled from code', async () => {
    const { fixture } = await render(ReactiveHost, { providers });
    const control = fixture.componentInstance.status;
    const combobox = screen.getByRole<HTMLButtonElement>('combobox', { name: 'Status' });

    control.setValue('all');
    await fixture.whenStable();
    expect(combobox.textContent).toContain('All');

    control.disable();
    await fixture.whenStable();
    expect(combobox.disabled).toBe(true);
  });
});

describe('SelectComponent in a template-driven form', () => {
  it('AC-POL-09 shows the model value and writes the chosen option back through ngModel', async () => {
    const { fixture } = await render(TemplateDrivenHost, { providers });
    const user = userEvent.setup();
    await fixture.whenStable();
    expect(screen.getByRole('combobox', { name: 'Status' }).textContent).toContain('Active');

    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'All' }));

    expect(fixture.componentInstance.status).toBe('all');
  });
});
