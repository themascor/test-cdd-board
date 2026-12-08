// @ts-check
// AC-PERF-03: every `@for` tracks by the item's `id`, as in `track policy.id`.

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      trackById: "Track this @for by the item's id: `track {{item}}.id`.",
    },
  },
  create(context) {
    const services = /** @type {any} */ (context.sourceCode.parserServices);

    return /** @type {any} */ ({
      ForLoopBlock(/** @type {any} */ node) {
        const item = /** @type {string} */ (node.item.name);
        const track = node.trackBy.ast;
        const tracksItemId =
          track.type === 'PropertyRead' &&
          track.name === 'id' &&
          track.receiver.type === 'PropertyRead' &&
          track.receiver.name === item &&
          track.receiver.receiver.type === 'ImplicitReceiver';
        if (!tracksItemId) {
          context.report({
            loc: services.convertNodeSourceSpanToLoc(node.sourceSpan),
            messageId: 'trackById',
            data: { item },
          });
        }
      },
    });
  },
};
