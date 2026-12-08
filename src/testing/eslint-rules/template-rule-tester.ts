import { RuleTester } from 'eslint';
import { templateParser } from 'angular-eslint';

/** A `RuleTester` that parses each case as an Angular template, as `**\/*.html` files are. */
export function templateRuleTester(): RuleTester {
  return new RuleTester({
    languageOptions: { parser: templateParser },
  });
}
