import { rules } from './local-rules';
import { typescriptRuleTester } from './typescript-rule-tester';

const rule = rules['no-declaration-between-functions'];

describe('AC-CODE-05 no-declaration-between-functions', () => {
  typescriptRuleTester().run('no-declaration-between-functions', rule, {
    valid: [
      {
        name: 'AC-CODE-05 declarations before the first function',
        code: `const LIMIT = 3;
          interface Row { id: number }
          export function first(): number { return LIMIT; }
          export function second(): number { return 2; }`,
      },
      {
        name: 'AC-CODE-05 a file of functions only',
        code: `function a(): void {}\nfunction b(): void {}`,
      },
      {
        name: 'AC-CODE-05 imports and exports of names between functions',
        code: `function a(): void {}\nimport { x } from './x';\nexport { a };`,
      },
      {
        name: 'AC-CODE-05 a function-valued constant before another function',
        code: `const LIMIT = 3;\nexport const guard = () => LIMIT;\nexport function other(): void {}`,
      },
      {
        name: 'AC-CODE-05 a class and its constants with no function',
        code: `const A = 1;\nclass B {}\nconst C = 2;`,
      },
      {
        name: 'AC-CODE-05 a declaration inside a function',
        code: `function a(): number { const inner = 1; return inner; }`,
      },
    ],
    invalid: [
      {
        name: 'AC-CODE-05 a constant after a function',
        code: `function a(): void {}\nconst LIMIT = 3;`,
        errors: [{ messageId: 'declarationAfterFunction', data: { name: 'LIMIT' } }],
      },
      {
        name: 'AC-CODE-05 an exported constant between two functions',
        code: `export function a(): void {}\nexport const LIMIT = 3;\nexport function b(): void {}`,
        errors: [{ messageId: 'declarationAfterFunction', data: { name: 'LIMIT' } }],
      },
      {
        name: 'AC-CODE-05 a class after a function',
        code: `function a(): void {}\nclass Box {}`,
        errors: [{ messageId: 'declarationAfterFunction', data: { name: 'Box' } }],
      },
      {
        name: 'AC-CODE-05 an interface and a type after a function',
        code: `function a(): void {}\ninterface Row { id: number }\ntype Id = number;`,
        errors: [
          { messageId: 'declarationAfterFunction', data: { name: 'Row' } },
          { messageId: 'declarationAfterFunction', data: { name: 'Id' } },
        ],
      },
      {
        name: 'AC-CODE-05 a constant after a function-valued constant',
        code: `export const guard = () => true;\nexport const LIMIT = 3;`,
        errors: [{ messageId: 'declarationAfterFunction', data: { name: 'LIMIT' } }],
      },
    ],
  });
});
