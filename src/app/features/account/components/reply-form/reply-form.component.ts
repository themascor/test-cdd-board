import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  type ValidatorFn,
} from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

import { FieldErrorComponent } from '../../../../shared/components/field-error/field-error.component';
import { MessagesStore } from '../../state/messages.store';
import { REPLY_FIELD_MESSAGES, REPLY_MAX_LENGTH } from './reply-form.constants';

let nextId = 0;

/** A text of spaces only is no message: it fails as `required` does. */
const notBlank: ValidatorFn = (control) =>
  typeof control.value === 'string' && control.value.trim() === '' ? { required: true } : null;

/**
 * The inline reply form under a message (AC-ACCT-18): a Reactive Form with the reply's text
 * (required, at most 2000 characters). Send hands the text to the messages store and emits `sent`
 * once the reply has gone through; Send is disabled while the form is invalid or the reply is
 * being sent. `cancelled` fires on Cancel.
 */
@Component({
  selector: 'app-reply-form',
  imports: [ReactiveFormsModule, TranslatePipe, FieldErrorComponent],
  templateUrl: './reply-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReplyForm {
  /** The id of the message being answered. */
  readonly messageId = input.required<number>();
  /** Emits once the reply has been sent. */
  readonly sent = output();
  /** The text the field holds when the form opens, such as a draft kept from before. */
  readonly draft = input('');
  /** The reply is on its way: Send and Cancel are disabled. */
  readonly sending = input(false);
  /** Emits the field's text whenever the person changes it. */
  readonly draftChange = output<string>();
  /** Emits the field's text when Send is pressed on a valid form. */
  readonly submitted = output<string>();
  /** Emits when Cancel is pressed. */
  readonly cancelled = output();

  private readonly store = inject(MessagesStore);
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

  private readonly status = toSignal(this.form.statusChanges, { initialValue: this.form.status });

  /** This message's reply is on its way to the server. */
  protected readonly storeSending = computed(() => this.store.sending().has(this.messageId()));
  protected readonly canSend = computed(() => this.status() === 'VALID' && !this.storeSending());

  constructor() {
    // The form opens when the person asks to reply, so the cursor goes into it.
    afterNextRender(() => {
      this.field().nativeElement.focus();
    });
  }

  protected async send(): Promise<void> {
    if (!this.canSend()) return;
    const sent = await this.store.reply(this.messageId(), this.form.controls.body.value);
    if (sent) this.sent.emit();
  }
}
