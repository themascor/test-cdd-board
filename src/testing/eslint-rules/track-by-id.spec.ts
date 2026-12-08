import { rules } from '../../../eslint-rules';
import { templateRuleTester } from './template-rule-tester';

const rule = rules['track-by-id'];

describe('AC-PERF-03 track-by-id', () => {
  templateRuleTester().run('track-by-id', rule, {
    valid: [
      {
        name: 'AC-PERF-03 tracks by the item id',
        code: `@for (policy of policies(); track policy.id) { <li>{{ policy.id }}</li> }`,
      },
      {
        name: 'AC-PERF-03 tracks by id with an alias',
        code: `@for (row of rows(); track row.id; let i = $index) { <li>{{ i }}</li> }`,
      },
      {
        name: 'AC-PERF-03 nested loops each track by their own id',
        code: `@for (a of accounts(); track a.id) { @for (p of a.policies; track p.id) { <i></i> } }`,
      },
      {
        name: 'AC-PERF-03 a template without a loop',
        code: `<ul><li>{{ 'a.b' | translate }}</li></ul>`,
      },
    ],
    invalid: [
      {
        name: 'AC-PERF-03 tracks by the item itself',
        code: `@for (policy of policies(); track policy) { <li></li> }`,
        errors: [{ messageId: 'trackById', data: { item: 'policy' } }],
      },
      {
        name: 'AC-PERF-03 tracks by $index',
        code: `@for (policy of policies(); track $index) { <li></li> }`,
        errors: [{ messageId: 'trackById', data: { item: 'policy' } }],
      },
      {
        name: 'AC-PERF-03 tracks by another property',
        code: `@for (policy of policies(); track policy.number) { <li></li> }`,
        errors: [{ messageId: 'trackById', data: { item: 'policy' } }],
      },
      {
        name: 'AC-PERF-03 tracks by a function call',
        code: `@for (policy of policies(); track keyOf($index, policy)) { <li></li> }`,
        errors: [{ messageId: 'trackById', data: { item: 'policy' } }],
      },
      {
        name: 'AC-PERF-03 tracks by the id of a different variable',
        code: `@for (a of accounts(); track a.id) { @for (p of a.policies; track a.id) { <i></i> } }`,
        errors: [{ messageId: 'trackById', data: { item: 'p' } }],
      },
      {
        name: 'AC-PERF-03 tracks by a nested id',
        code: `@for (row of rows(); track row.policy.id) { <li></li> }`,
        errors: [{ messageId: 'trackById', data: { item: 'row' } }],
      },
    ],
  });
});
