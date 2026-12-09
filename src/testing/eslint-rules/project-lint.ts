import { ESLint } from 'eslint';

const FIXTURE_FILES = ['src/app/fixture/*.ts'];

// The fixture files don't exist on disk, so the project service takes them as default-project
// files; every rule, option and path alias still comes from the project's own `eslint.config.js`.
const PROJECT_ESLINT = new ESLint({
  overrideConfig: {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['ng-openapi.config.ts', ...FIXTURE_FILES] },
      },
    },
  },
});

/**
 * The rule IDs the project's own ESLint config reports for `code`, as if it were the file at
 * `filePath` (a path matching `src/app/fixture/*.ts`).
 */
export async function reportedRules(filePath: string, code: string): Promise<string[]> {
  const [result] = await PROJECT_ESLINT.lintText(code, { filePath });
  return (result?.messages ?? []).map((message) => message.ruleId ?? message.message);
}
