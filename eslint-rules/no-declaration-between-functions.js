// @ts-check
// AD-27: a module-level declaration may not follow the first module-level function.

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: { declarationAfterFunction: 'not implemented' },
  },
  create() {
    throw new Error('not implemented');
  },
};
