// @ts-check
/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      rawText: 'Template text "{{text}}" is not translated. Use `{{ key | translate }}`.',
      rawAttribute:
        'The {{name}} attribute "{{text}}" is not translated. Bind it with `[{{name}}]="key | translate"`.',
    },
  },
  create() {
    throw new Error('not implemented');
  },
};
