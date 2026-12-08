// @ts-check
/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      trackById: "Track this @for by the item's id: `track {{item}}.id`.",
    },
  },
  create() {
    throw new Error('not implemented');
  },
};
