import { RuleTester } from 'eslint';
import { parser } from 'typescript-eslint';

/** A `RuleTester` that parses each case as TypeScript, as `**\/*.ts` files are. */
export function typescriptRuleTester(): RuleTester {
  return new RuleTester({
    languageOptions: { parser, sourceType: 'module' },
  });
}
