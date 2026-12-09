// The project's own ESLint rules sit in `eslint-rules/` at the repository root, outside every
// alias of `tsconfig.json`; the specs of those rules import them through this file.
// eslint-disable-next-line no-restricted-imports -- the only way to reach the root folder: no alias points outside `src/`.
export { rules } from '../../../eslint-rules';
