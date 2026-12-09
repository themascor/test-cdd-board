import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

import { FieldErrorComponent } from '@shared/components/field-error/field-error.component';
import { SelectOption } from '@shared/components/select/models/select.model';
import { SelectComponent } from '@shared/components/select/select.component';

@Component({
  selector: 'app-select-host',
  imports: [ReactiveFormsModule, SelectComponent, FieldErrorComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="m-8 flex w-80 flex-col gap-2"
      [formGroup]="form"
      (ngSubmit)="saved.set(form.controls.status.value)"
    >
      <span id="status-label">{{ 'host.status' | translate }}</span>
      <app-select
        formControlName="status"
        labelledBy="status-label"
        [options]="options"
        [placeholder]="'host.choose' | translate"
        [describedBy]="error.id"
        [invalid]="form.controls.status.invalid && form.controls.status.touched"
      />
      <app-field-error
        #error="appFieldError"
        [control]="form.controls.status"
        [messages]="messages"
      />
      <button type="submit">{{ 'host.save' | translate }}</button>
      <button type="button">{{ 'host.after' | translate }}</button>
      <output>{{ saved() }}</output>
    </form>
  `,
})
export class SelectHostComponent {
  protected readonly options: readonly SelectOption<string>[] = [
    { value: 'all', label: 'All' },
    { value: 'active', label: 'Active', disabled: true },
    { value: 'review', label: 'Under review' },
    { value: 'closed', label: 'Closed' },
  ];
  protected readonly messages = { required: 'host.required' };
  protected readonly saved = signal<string | null>(null);
  protected readonly form = new FormGroup({
    // eslint-disable-next-line @typescript-eslint/unbound-method -- Validators.required never reads `this`
    status: new FormControl<string | null>(null, [Validators.required]),
  });
}
