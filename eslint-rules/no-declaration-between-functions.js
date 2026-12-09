// @ts-check
// AD-27 (AC-CODE-05): once a file has a module-level function, no module-level declaration
// (constant, class, interface, type or enum) follows it. A constant holding a function counts as
// a function (DEC-55).

const DECLARATIONS = new Set([
  'ClassDeclaration',
  'TSInterfaceDeclaration',
  'TSTypeAliasDeclaration',
  'TSEnumDeclaration',
]);

/** @param {any} declarator a `VariableDeclarator` node */
function holdsFunction(declarator) {
  const type = declarator.init?.type;
  return type === 'ArrowFunctionExpression' || type === 'FunctionExpression';
}

/**
 * @param {any} statement a top-level statement
 * @returns {any} the statement without its `export` wrapper
 */
function unwrapExport(statement) {
  return statement.type === 'ExportNamedDeclaration' && statement.declaration
    ? statement.declaration
    : statement;
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      declarationAfterFunction:
        'Declare `{{name}}` before the first function of the file, or move it to its own file: nothing is declared between functions.',
    },
  },
  create(context) {
    /**
     * @param {any} node the node to report
     * @param {string | undefined} name what it declares
     */
    const report = (node, name) =>
      context.report({ node, messageId: 'declarationAfterFunction', data: { name } });

    return {
      Program(/** @type {any} */ program) {
        let seenFunction = false;
        for (const statement of program.body) {
          const declaration = unwrapExport(statement);
          if (declaration.type === 'FunctionDeclaration') {
            seenFunction = true;
          } else if (declaration.type === 'VariableDeclaration') {
            for (const declarator of declaration.declarations) {
              if (holdsFunction(declarator)) {
                seenFunction = true;
              } else if (seenFunction) {
                report(declarator, declarator.id.name);
              }
            }
          } else if (seenFunction && DECLARATIONS.has(declaration.type)) {
            report(declaration, declaration.id?.name);
          }
        }
      },
    };
  },
};
