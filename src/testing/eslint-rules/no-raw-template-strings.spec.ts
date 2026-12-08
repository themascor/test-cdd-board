import { rules } from '../../../eslint-rules';
import { templateRuleTester } from './template-rule-tester';

const rule = rules['no-raw-template-strings'];
const attributes = ['placeholder', 'aria-label', 'title', 'alt'] as const;

describe('AC-I18N-01 no-raw-template-strings', () => {
  templateRuleTester().run('no-raw-template-strings', rule, {
    valid: [
      {
        name: 'AC-I18N-01 a translated key built by concatenation',
        code: `<p>{{ ('a.' + key()) | translate }}</p>`,
      },
      {
        name: 'AC-I18N-01 a translated key built by a template literal',
        code: '<p>{{ `a.${key()}` | translate }}</p>',
      },
      {
        name: 'AC-I18N-01 arithmetic without a string',
        code: `<p>{{ count() + 1 }}</p>`,
      },
      {
        name: 'AC-I18N-01 a translated key inside an interpolation',
        code: `<p>{{ 'a.b' | translate }}</p>`,
      },
      {
        name: 'AC-I18N-01 a translated conditional of keys',
        code: `<p>{{ (open() ? 'a.close' : 'a.open') | translate }}</p>`,
      },
      {
        name: 'AC-I18N-01 a translated key in an interpolated attribute',
        code: `<input placeholder="{{ (open() ? 'a.close' : 'a.open') | translate }}" />`,
      },

      {
        name: 'AC-I18N-01 text through the translate pipe',
        code: `<h1>{{ 'common.notBuilt.title' | translate }}</h1>`,
      },
      { name: 'AC-I18N-01 a signal read', code: `<p>{{ feature() }}</p>` },
      {
        name: 'AC-I18N-01 text without letters',
        code: `<span>•</span><span>12 / 34</span><span>—</span>`,
      },
      {
        name: 'AC-I18N-01 pipes separated by a space',
        code: `{{ 'a.b' | translate }} {{ 'c.d' | translate }}`,
      },
      {
        name: 'AC-I18N-01 structural text in control flow',
        code: `@if (ready()) { <p>{{ 'a.b' | translate }}</p> }`,
      },
      ...attributes.flatMap((name) => [
        {
          name: `AC-I18N-01 [${name}] through the translate pipe`,
          code: `<input [${name}]="'a.b' | translate" />`,
        },
        {
          name: `AC-I18N-01 [attr.${name}] through the translate pipe`,
          code: `<input [attr.${name}]="'a.b' | translate" />`,
        },
        {
          name: `AC-I18N-01 ${name} interpolating the translate pipe`,
          code: `<input ${name}="{{ 'a.b' | translate }}" />`,
        },
        { name: `AC-I18N-01 ${name} bound to a signal`, code: `<input [${name}]="label()" />` },
        { name: `AC-I18N-01 an empty ${name}`, code: `<img ${name}="" />` },
      ]),
      {
        name: 'AC-I18N-01 attributes that are not user-facing text',
        code: `<button type="button" class="Primary action" id="Save" aria-labelledby="Heading"></button>`,
      },
    ],
    invalid: [
      {
        name: 'AC-I18N-01 a string concatenated in an interpolation',
        code: `<p>{{ 'Total: ' + count() }}</p>`,
        errors: [{ messageId: 'rawText', data: { text: 'Total:' } }],
      },
      {
        name: 'AC-I18N-01 a string after && in an interpolation',
        code: `<p>{{ ready() && 'Ready' }}</p>`,
        errors: [{ messageId: 'rawText', data: { text: 'Ready' } }],
      },
      {
        name: 'AC-I18N-01 a template literal in an interpolation',
        code: '<p>{{ `Hello` }}</p>',
        errors: [{ messageId: 'rawText', data: { text: 'Hello' } }],
      },
      {
        name: 'AC-I18N-01 a template literal with a substitution in an interpolation',
        code: '<p>{{ `Hello ${name()}` }}</p>',
        errors: [{ messageId: 'rawText', data: { text: 'Hello' } }],
      },
      {
        name: 'AC-I18N-01 a string literal in an interpolation',
        code: `<p>{{ 'Loading' }}</p>`,
        errors: [{ messageId: 'rawText', data: { text: 'Loading' } }],
      },
      {
        name: 'AC-I18N-01 a conditional of strings in an interpolation',
        code: `<p>{{ open() ? 'Close' : 'Open' }}</p>`,
        errors: [
          { messageId: 'rawText', data: { text: 'Close' } },
          { messageId: 'rawText', data: { text: 'Open' } },
        ],
      },
      {
        name: 'AC-I18N-01 a string fallback in an interpolation',
        code: `<p>{{ name() ?? 'Unknown' }}</p>`,
        errors: [{ messageId: 'rawText', data: { text: 'Unknown' } }],
      },
      {
        name: 'AC-I18N-01 a parenthesised conditional of strings in an interpolation',
        code: `<p>{{ (open() ? 'Close' : 'Open') }}</p>`,
        errors: [
          { messageId: 'rawText', data: { text: 'Close' } },
          { messageId: 'rawText', data: { text: 'Open' } },
        ],
      },
      {
        name: 'AC-I18N-01 a string through a pipe other than translate',
        code: `<p>{{ 'Loading' | lowercase }}</p>`,
        errors: [{ messageId: 'rawText', data: { text: 'Loading' } }],
      },
      ...attributes.flatMap((name) => [
        {
          name: `AC-I18N-01 a concatenation in [${name}]`,
          code: `<input [${name}]="'Search ' + name()" />`,
          errors: [{ messageId: 'rawAttribute' as const, data: { name, text: 'Search' } }],
        },
        {
          name: `AC-I18N-01 a concatenation in an interpolated ${name}`,
          code: `<input ${name}="{{ 'Search ' + name() }}" />`,
          errors: [{ messageId: 'rawAttribute' as const, data: { name, text: 'Search' } }],
        },
        {
          name: `AC-I18N-01 a template literal in [${name}]`,
          code: '<input [' + name + ']="`Search ${name()}`" />',
          errors: [{ messageId: 'rawAttribute' as const, data: { name, text: 'Search' } }],
        },
        {
          name: `AC-I18N-01 a template literal in an interpolated ${name}`,
          code: '<input ' + name + '="{{ `Search ${name()}` }}" />',
          errors: [{ messageId: 'rawAttribute' as const, data: { name, text: 'Search' } }],
        },
        {
          name: `AC-I18N-01 a string literal in an interpolated ${name}`,
          code: `<input ${name}="{{ 'Search' }}" />`,
          errors: [{ messageId: 'rawAttribute' as const, data: { name, text: 'Search' } }],
        },
        {
          name: `AC-I18N-01 a string through a pipe other than translate in [${name}]`,
          code: `<input [${name}]="'Search' | lowercase" />`,
          errors: [{ messageId: 'rawAttribute' as const, data: { name, text: 'Search' } }],
        },
      ]),

      {
        name: 'AC-I18N-01 a text node',
        code: `<h1>Not built yet</h1>`,
        errors: [{ messageId: 'rawText', data: { text: 'Not built yet' } }],
      },
      {
        name: 'AC-I18N-01 a text node in control flow',
        code: `@if (ready()) { <p>Loading</p> }`,
        errors: [{ messageId: 'rawText', data: { text: 'Loading' } }],
      },
      {
        name: 'AC-I18N-01 text beside an interpolation',
        code: `<p>Total {{ count() }}</p>`,
        errors: [{ messageId: 'rawText', data: { text: 'Total' } }],
      },
      {
        name: 'AC-I18N-01 text after an interpolation',
        code: `<p>{{ count() }} accounts</p>`,
        errors: [{ messageId: 'rawText', data: { text: 'accounts' } }],
      },
      ...attributes.flatMap((name) => [
        {
          name: `AC-I18N-01 a literal ${name}`,
          code: `<input ${name}="Search" />`,
          errors: [{ messageId: 'rawAttribute' as const, data: { name, text: 'Search' } }],
        },
        {
          name: `AC-I18N-01 a string bound to [${name}]`,
          code: `<input [${name}]="'Search'" />`,
          errors: [{ messageId: 'rawAttribute' as const, data: { name, text: 'Search' } }],
        },
        {
          name: `AC-I18N-01 a string bound to [attr.${name}]`,
          code: `<input [attr.${name}]="'Search'" />`,
          errors: [{ messageId: 'rawAttribute' as const, data: { name, text: 'Search' } }],
        },
        {
          name: `AC-I18N-01 a ${name} with text around an interpolation`,
          code: `<input ${name}="Search {{ label() }}" />`,
          errors: [{ messageId: 'rawAttribute' as const, data: { name, text: 'Search' } }],
        },
        {
          name: `AC-I18N-01 a conditional of strings in [${name}]`,
          code: `<input [${name}]="open() ? 'Close' : 'Open'" />`,
          errors: [
            { messageId: 'rawAttribute' as const, data: { name, text: 'Close' } },
            { messageId: 'rawAttribute' as const, data: { name, text: 'Open' } },
          ],
        },
      ]),
    ],
  });
});
