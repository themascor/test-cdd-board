import { Component } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';

import { IconFiles } from '../icon/icon-files.service';
import { SelectOption } from './models/select.model';
import { SelectComponent } from './select.component';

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
@Component({
  imports: [ReactiveFormsModule, SelectComponent],
  template: `
    <span id="status-label">{{ caption }}</span>
    <app-select
      [formControl]="status"
      [options]="options"
      labelledBy="status-label"
      describedBy="status-error"
    />
    <button type="button">{{ nextButton }}</button>
  `,
})
class LabelledHost {
  readonly caption = 'Status filter';
  readonly nextButton = 'After';
  readonly options: readonly SelectOption<string>[] = [
    { value: 'all', label: 'All' },
    { value: 'active', label: 'Active', disabled: true },
    { value: 'review', label: 'Under review' },
    { value: 'closed', label: 'Closed' },
  ];
  readonly status = new FormControl<string | null>('all');
}

interface Plan {
  readonly id: number;
  readonly name: string;
}

@Component({
  imports: [ReactiveFormsModule, SelectComponent],
  template: `<app-select
    [formControl]="plan"
    [options]="options"
    [compareWith]="samePlan"
    label="Plan"
  />`,
})
class ObjectValueHost {
  readonly options: readonly SelectOption<Plan>[] = [
    { value: { id: 1, name: 'Basic' }, label: 'Basic' },
    { value: { id: 2, name: 'Plus' }, label: 'Plus' },
  ];
  // A different object than the option's, as a form built from saved data holds.
  readonly plan = new FormControl<Plan | null>({ id: 2, name: 'Plus' });
  readonly samePlan = (a: Plan | null, b: Plan | null): boolean => a?.id === b?.id;
}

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

describe('SelectComponent with object values', () => {
  it('AC-POL-09 matches the written value to an option with compareWith', async () => {
    await render(ObjectValueHost, { providers });

    expect(screen.getByRole('combobox', { name: 'Plan' }).textContent).toContain('Plus');

    await userEvent.setup().click(screen.getByRole('combobox', { name: 'Plan' }));
    const options = await screen.findAllByRole('option');
    expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'true']);
  });
});

describe('SelectComponent accessibility', () => {
  async function renderLabelled() {
    const view = await render(LabelledHost, { providers });
    const user = userEvent.setup();
    const combobox = screen.getByRole<HTMLButtonElement>('combobox', { name: 'Status filter' });
    return { ...view, user, combobox };
  }

  it('AC-A11Y-04 takes its accessible name from the element labelledBy points at', async () => {
    const { combobox } = await renderLabelled();

    expect(combobox.getAttribute('aria-labelledby')).toBe('status-label');
    expect(combobox.getAttribute('aria-describedby')).toBe('status-error');
  });

  it('AC-A11Y-05 exposes combobox, listbox and option roles with their states', async () => {
    const { combobox, user } = await renderLabelled();
    expect(combobox.getAttribute('aria-haspopup')).toBe('listbox');
    expect(combobox.getAttribute('aria-expanded')).toBe('false');

    await user.click(combobox);

    const listbox = await screen.findByRole('listbox');
    expect(combobox.getAttribute('aria-expanded')).toBe('true');
    expect(combobox.getAttribute('aria-controls')).toBe(listbox.id);
    const options = screen.getAllByRole('option');
    expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
      'false',
    ]);
  });

  it('AC-A11Y-05 ArrowDown opens the list on the selected option, then ArrowDown and ArrowUp move the active option past disabled ones', async () => {
    const { combobox, user } = await renderLabelled();
    combobox.focus();

    await user.keyboard('{ArrowDown}');
    const options = await screen.findAllByRole('option');
    expect(combobox.getAttribute('aria-expanded')).toBe('true');
    expect(combobox.getAttribute('aria-activedescendant')).toBe(options[0]?.id);

    await user.keyboard('{ArrowDown}');
    expect(combobox.getAttribute('aria-activedescendant')).toBe(options[2]?.id);

    await user.keyboard('{ArrowDown}{ArrowUp}');
    expect(combobox.getAttribute('aria-activedescendant')).toBe(options[2]?.id);
  });

  it('AC-A11Y-05 Enter picks the active option and closes the list', async () => {
    const { combobox, user, fixture } = await renderLabelled();
    combobox.focus();

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    expect(fixture.componentInstance.status.value).toBe('review');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(combobox.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(combobox);
  });

  it('AC-A11Y-05 Escape closes the list, keeps the value and keeps focus on the combobox', async () => {
    const { combobox, user, fixture } = await renderLabelled();
    combobox.focus();

    await user.keyboard('{ArrowDown}{ArrowDown}{Escape}');

    expect(fixture.componentInstance.status.value).toBe('all');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(combobox);
  });

  it('AC-A11Y-05 Tab picks the active option, closes the list and moves focus on', async () => {
    const { combobox, user, fixture } = await renderLabelled();
    combobox.focus();

    await user.keyboard('{ArrowDown}{ArrowDown}');
    await user.tab();

    expect(fixture.componentInstance.status.value).toBe('review');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After' }));
  });

  it('AC-A11Y-05 keeps focus on the combobox when an option is clicked', async () => {
    const { combobox, user } = await renderLabelled();

    await user.click(combobox);
    await user.click(await screen.findByRole('option', { name: 'Closed' }));

    expect(document.activeElement).toBe(combobox);
  });

  it('AC-A11Y-05 Escape closes the list without reaching a dialog or panel around the select', async () => {
    const { combobox, user } = await renderLabelled();
    const outer = vi.fn();
    document.body.addEventListener('keydown', outer);
    combobox.focus();

    await user.keyboard('{ArrowDown}');
    outer.mockClear();
    await user.keyboard('{Escape}');
    document.body.removeEventListener('keydown', outer);

    expect(screen.queryByRole('listbox')).toBeNull();
    expect(outer).not.toHaveBeenCalled();
  });
});
