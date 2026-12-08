// @ts-check
// AD-10: a template shows no raw string. Text nodes with letters, and the placeholder,
// aria-label, title and alt attributes, must go through the `translate` pipe. A string inside
// `{{ }}` counts too, unless the `translate` pipe is applied to it. ICU expressions
// (`{n, plural, ...}`) are not visited: no template uses one. Review items, not reported: a string
// held in a `@let`, and a text attribute on a component input (`<app-x label="Save">`).

const USER_FACING_ATTRIBUTES = new Set(['placeholder', 'aria-label', 'title', 'alt']);
const LETTER = /\p{L}/u;

/**
 * The string pieces with letters that an expression shows without `translate`: an interpolation's
 * text, a string literal or template literal, and the branches of a conditional, a fallback or a
 * concatenation.
 * @param {any} ast an Angular expression AST node
 * @returns {string[]}
 */
function rawStrings(ast) {
  switch (ast?.type) {
    case 'Interpolation':
      return [
        .../** @type {string[]} */ (ast.strings).map((s) => s.trim()).filter((s) => LETTER.test(s)),
        .../** @type {any[]} */ (ast.expressions).flatMap(rawStrings),
      ];
    case 'BindingPipe':
      // A value through `translate` is the compliant form; any other pipe still shows the string.
      return ast.name === 'translate' ? [] : rawStrings(ast.exp);
    case 'ParenthesizedExpression':
      return rawStrings(ast.expression);
    case 'LiteralPrimitive':
      return typeof ast.value === 'string' && LETTER.test(ast.value) ? [ast.value.trim()] : [];
    case 'Conditional':
      return [...rawStrings(ast.trueExp), ...rawStrings(ast.falseExp)];
    case 'TemplateLiteral':
      return [
        .../** @type {{ text: string }[]} */ (ast.elements)
          .map((element) => element.text.trim())
          .filter((text) => LETTER.test(text)),
        .../** @type {any[]} */ (ast.expressions).flatMap(rawStrings),
      ];
    case 'Binary':
      return ['||', '??', '&&', '+'].includes(ast.operation)
        ? [...rawStrings(ast.left), ...rawStrings(ast.right)]
        : [];
    default:
      return [];
  }
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      rawText: 'Template text "{{text}}" is not translated. Show it through the translate pipe.',
      rawAttribute:
        'The {{name}} attribute "{{text}}" is not translated. Bind it with `[{{name}}]="key | translate"`.',
    },
  },
  create(context) {
    const services = /** @type {any} */ (context.sourceCode.parserServices);
    const locOf = (/** @type {any} */ node) => services.convertNodeSourceSpanToLoc(node.sourceSpan);

    return /** @type {any} */ ({
      Text(/** @type {any} */ node) {
        const text = /** @type {string} */ (node.value).trim();
        if (LETTER.test(text))
          context.report({ loc: locOf(node), messageId: 'rawText', data: { text } });
      },
      BoundText(/** @type {any} */ node) {
        for (const text of rawStrings(node.value.ast)) {
          context.report({ loc: locOf(node), messageId: 'rawText', data: { text } });
        }
      },
      TextAttribute(/** @type {any} */ node) {
        const text = /** @type {string} */ (node.value).trim();
        if (USER_FACING_ATTRIBUTES.has(node.name) && LETTER.test(text)) {
          context.report({
            loc: locOf(node),
            messageId: 'rawAttribute',
            data: { name: node.name, text },
          });
        }
      },
      BoundAttribute(/** @type {any} */ node) {
        if (!USER_FACING_ATTRIBUTES.has(node.name)) return;
        for (const text of rawStrings(node.value.ast)) {
          context.report({
            loc: locOf(node),
            messageId: 'rawAttribute',
            data: { name: node.name, text },
          });
        }
      },
    });
  },
};
