import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  type ValidatorFn,
} from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

import { FieldErrorComponent } from '../../../../shared/components/field-error/field-error.component';
import { REPLY_FIELD_MESSAGES, REPLY_MAX_LENGTH } from './reply-form.constants';

let nextId = 0;

/** A text of spaces only is no message: it fails as `required` does. */
const notBlank: ValidatorFn = (control) =>
  typeof control.value === 'string' && control.value.trim() === '' ? { required: true } : null;

/**
 * The inline reply form under a message (AC-ACCT-18): a Reactive Form with the reply's text
 * (required, at most 2000 characters). It knows nothing of where the reply goes: `draftChange`
 * reports the text as it is typed, `submitted` hands it over when Send is pressed on a valid form,
 * and `cancelled` fires on Cancel. Send is disabled while the form is invalid or `sending`.
 */
@Component({
  selector: 'app-reply-form',
  imports: [ReactiveFormsModule, TranslatePipe, FieldErrorComponent],
  templateUrl: './reply-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReplyForm {
  /** The text the field holds, such as a draft kept from before the form was made again. */
  readonly draft = input('');
  /** The reply is on its way: Send and Cancel are disabled. */
  readonly sending = input(false);
  /** Emits the field's text whenever the person changes it. */
  readonly draftChange = output<string>();
  /** Emits the field's text when Send is pressed on a valid form. */
  readonly submitted = output<string>();
  /** Emits when Cancel is pressed. */
  readonly cancelled = output();

  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field');

  protected readonly form = new FormGroup({
    body: new FormControl('', {
      nonNullable: true,
      // eslint-disable-next-line @typescript-eslint/unbound-method -- the validators never read `this`
      validators: [Validators.required, notBlank, Validators.maxLength(REPLY_MAX_LENGTH)],
    }),
  });

  protected readonly messages = REPLY_FIELD_MESSAGES;
  protected readonly fieldId = `app-reply-form-${String(nextId++)}`;

  /** Changes with every event of the form, so that the template reads its validity again. */
  private readonly revision = signal(0);
  protected readonly canSend = computed(() => {
    this.revision();
    return this.form.valid && !this.sending();
  });

  constructor() {
    this.form.events.pipe(takeUntilDestroyed()).subscribe(() => {
      this.revision.update((n) => n + 1);
    });
    this.form.controls.body.valueChanges.pipe(takeUntilDestroyed()).subscribe((text) => {
      this.draftChange.emit(text);
    });
    // The draft fills the field without reporting it back: it is the text the field has.
    effect(() => {
      const draft = this.draft();
      untracked(() => {
        if (this.form.controls.body.value !== draft) {
          this.form.controls.body.setValue(draft, { emitEvent: false });
          this.revision.update((n) => n + 1);
        }
      });
    });
    // The form opens when the person asks to reply, so the cursor goes into it.
    afterNextRender(() => {
      this.field().nativeElement.focus();
    });
  }

  protected send(): void {
    if (!this.canSend()) return;
    this.submitted.emit(this.form.controls.body.value);
  }
}
