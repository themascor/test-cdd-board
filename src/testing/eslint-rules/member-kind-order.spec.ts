import { rules } from './local-rules';
import { typescriptRuleTester } from './typescript-rule-tester';

const rule = rules['member-kind-order'];

describe('AC-CODE-03 member-kind-order', () => {
  typescriptRuleTester().run('member-kind-order', rule, {
    valid: [
      {
        name: 'AC-CODE-03 inject, then state, then computed',
        code: `class A {
          private readonly http = inject(HttpClient);
          readonly count = signal(0);
          readonly double = computed(() => this.count() * 2);
        }`,
      },
      {
        name: 'AC-CODE-03 inputs, outputs and queries count as state',
        code: `class A {
          private readonly store = inject(Store);
          readonly id = input.required<string>();
          readonly closed = output<void>();
          readonly host = viewChild('host');
          readonly label = computed(() => this.id());
        }`,
      },
      {
        name: 'AC-CODE-03 a property of an injected object is an inject field',
        code: `class A {
          private readonly account = inject(AccountStore).account;
          private readonly api = inject(Api);
          readonly count = signal(0);
        }`,
      },
      {
        name: 'AC-CODE-03 a class with one kind of field',
        code: `class A { a = 1; b = 'two'; }`,
      },
      {
        name: 'AC-CODE-03 methods and the constructor between fields are not this rule',
        code: `class A {
          readonly count = signal(0);
          constructor() {}
          readonly double = computed(() => this.count() * 2);
        }`,
      },
      {
        name: 'AC-CODE-03 static fields and arrow-function fields are skipped',
        code: `class A {
          readonly double = computed(() => 2);
          static readonly KEY = 'a';
          readonly onClick = () => 1;
        }`,
      },
    ],
    invalid: [
      {
        name: 'AC-CODE-03 state before an inject field',
        code: `class A {
          readonly count = signal(0);
          private readonly http = inject(HttpClient);
        }`,
        errors: [{ messageId: 'fieldOrder', data: { kind: 'inject()', later: 'state' } }],
      },
      {
        name: 'AC-CODE-03 a computed value before state',
        code: `class A {
          readonly double = computed(() => 2);
          readonly count = signal(0);
        }`,
        errors: [{ messageId: 'fieldOrder', data: { kind: 'state', later: 'computed()' } }],
      },
      {
        name: 'AC-CODE-03 a computed value before an inject field',
        code: `class A {
          readonly count = signal(0);
          readonly double = computed(() => 2);
          private readonly http = inject(HttpClient);
        }`,
        errors: [{ messageId: 'fieldOrder', data: { kind: 'inject()', later: 'computed()' } }],
      },
      {
        name: 'AC-CODE-03 a typed inject call counts as an inject field',
        code: `class A {
          readonly count = signal(0);
          private readonly http = inject<HttpClient>(HttpClient);
        }`,
        errors: [{ messageId: 'fieldOrder' }],
      },
    ],
  });
});
