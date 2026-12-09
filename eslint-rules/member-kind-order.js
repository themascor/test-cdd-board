// @ts-check
// AD-27 (DEC-54): the fields of a class are ordered `inject()` first, then state (signals, inputs,
// outputs, queries and every other field), then `computed()` values. Methods, the constructor and
// static members are left to `@typescript-eslint/member-ordering` and are skipped here.

const KINDS = [
  { label: 'inject()', callee: 'inject' },
  { label: 'state', callee: null },
  { label: 'computed()', callee: 'computed' },
];
const STATE_RANK = 1;

/**
 * @param {any} expression the initialiser of a field
 * @returns {any} the call at the root of a chain of property reads, as in `inject(Store).account`
 */
function rootCall(expression) {
  let node = expression;
  while (node?.type === 'MemberExpression') {
    node = node.object;
  }
  return node;
}

/**
 * @param {any} field a `PropertyDefinition` node
 * @returns {number} the index of the field's kind in `KINDS`
 */
function rankOf(field) {
  const call = rootCall(field.value);
  if (call?.type !== 'CallExpression' || call.callee.type !== 'Identifier') {
    return STATE_RANK;
  }
  // A `computed()` read through a property is still a value of the class, so only `inject` roots count.
  const isChain = call !== field.value;
  const rank = KINDS.findIndex(
    (kind) => kind.callee === call.callee.name && (!isChain || kind.callee === 'inject'),
  );
  return rank === -1 ? STATE_RANK : rank;
}

/** @param {any} member a class member node */
function isInstanceField(member) {
  const isFunction =
    member.value?.type === 'ArrowFunctionExpression' || member.value?.type === 'FunctionExpression';
  return member.type === 'PropertyDefinition' && !member.static && !isFunction;
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      fieldOrder:
        'Put {{kind}} fields before {{later}} fields: inject(), then state, then computed().',
    },
  },
  create(context) {
    return {
      ClassBody(/** @type {any} */ body) {
        let highestRank = 0;
        for (const member of body.body.filter(isInstanceField)) {
          const rank = rankOf(member);
          if (rank < highestRank) {
            context.report({
              node: member,
              messageId: 'fieldOrder',
              data: { kind: KINDS[rank]?.label, later: KINDS[highestRank]?.label },
            });
          } else {
            highestRank = rank;
          }
        }
      },
    };
  },
};
