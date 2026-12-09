// @ts-check
// AD-27: the fields of a class are ordered `inject()` first, then state, then `computed()`.

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: { fieldOrder: 'not implemented' },
  },
  create() {
    throw new Error('not implemented');
  },
};
