// @ts-check
// angular-eslint strictTypeChecked + stylisticTypeChecked, template accessibility rules,
// and a written reason on every eslint-disable. Run with --max-warnings 0.
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const comments = require('@eslint-community/eslint-plugin-eslint-comments/configs');
const local = require('./eslint-rules');

module.exports = defineConfig([
  {
    ignores: [
      '.claude/',
      'specs/',
      'dist/',
      'coverage/',
      'out-tsc/',
      'playwright-report/',
      'test-results/',
      // Typings for the local plugin's plain JavaScript; no tsconfig includes them.
      'eslint-rules/**/*.d.ts',
    ],
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      angular.configs.tsRecommended,
    ],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: __dirname },
    },
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'app', style: 'camelCase' },
      ],
      // A red commit's stub (pipeline-tdd) names its unused parameters with a leading _.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      // Components, directives and services may be empty classes: the decorator is the point.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'app', style: 'kebab-case' },
      ],
      // AC-ARCH-01: no NgModule, every component standalone.
      '@angular-eslint/prefer-standalone': 'error',
      // AC-ARCH-07: every component is OnPush.
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
    },
  },
  {
    // AC-ARCH-04: models and types live in `models/<domain>.model.ts` or `types/<domain>.types.ts`.
    files: ['**/*.component.ts', '**/*.service.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSInterfaceDeclaration',
          message:
            'Declare interfaces in models/<domain>.model.ts or types/<domain>.types.ts, not in a component or service file.',
        },
        {
          selector: 'TSTypeAliasDeclaration',
          message:
            'Declare types in models/<domain>.model.ts or types/<domain>.types.ts, not in a component or service file.',
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      // AC-ARCH-01: `@if`, `@for` and `@switch`, never `*ngIf`, `*ngFor` or `ngSwitch`.
      '@angular-eslint/template/prefer-control-flow': 'error',
    },
  },
  {
    // `src/index.html` is the host page, not an Angular template: its <title> is static.
    files: ['**/*.html'],
    ignores: ['src/index.html'],
    plugins: { local },
    rules: {
      // AC-I18N-01 (AD-10): no raw string in a template.
      'local/no-raw-template-strings': 'error',
      // AC-PERF-03: every `@for` tracks by the item's id.
      'local/track-by-id': 'error',
    },
  },
  {
    files: ['**/*.ts', '**/*.html'],
    extends: [comments.recommended],
    rules: {
      '@eslint-community/eslint-comments/require-description': ['error', { ignore: [] }],
    },
  },
]);
