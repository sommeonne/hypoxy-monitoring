// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import playwright from 'eslint-plugin-playwright';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      'frontend/vite.config.ts.timestamp-*',
      'tests/playwright-report/**',
      'tests/test-results/**',
      'tests/blob-report/**',
      'tests/pipeline/runs/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      'no-console': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
  {
    // NestJS relies on classes with decorators, constructor injection and emitted metadata.
    files: ['services/**/*.ts', 'packages/nest-common/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'off',
      '@typescript-eslint/no-extraneous-class': 'off',
      '@typescript-eslint/parameter-properties': 'off',
    },
  },
  {
    files: ['**/*.spec.ts', '**/*.test.ts', '**/*.test.tsx'],
    rules: {
      '@typescript-eslint/unbound-method': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    files: ['frontend/**/*.{ts,tsx}'],
    plugins: { react, 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    languageOptions: { globals: globals.browser },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/prop-types': 'off',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: ['frontend/src/components/ui/**/*.tsx'],
    rules: {
      // Ported design-system primitives export a component together with its variants.
      'react-refresh/only-export-components': 'off',
    },
  },
  {
    // End-to-end tests and the code behind them (page objects, clients, fixtures).
    files: ['tests/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['tests/specs/**/*.ts', 'tests/src/**/*.ts'],
    extends: [playwright.configs['flat/recommended']],
    rules: {
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-focused-test': 'error',
      'playwright/no-skipped-test': 'error', // a known bug is test.fail(), never skip
      'playwright/no-force-option': 'error',
      'playwright/no-page-pause': 'error',
      'playwright/no-networkidle': 'error',
      'playwright/no-raw-locators': 'error', // no CSS or XPath: role, label or test id
      'playwright/no-conditional-in-test': 'error',
      'playwright/no-conditional-expect': 'error',
      'playwright/no-element-handle': 'error',
      'playwright/no-eval': 'error',
      'playwright/prefer-web-first-assertions': 'error',
      // A page object's expectLoaded() is an assertion.
      'playwright/expect-expect': ['error', { assertFunctionNames: ['expectLoaded'] }],
    },
  },
  {
    // Page objects and components: user-facing locators with a role or a label, or a test id.
    files: ['tests/src/ui/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'CallExpression[callee.property.name=/^getBy(Text|Placeholder|AltText|Title)$/]',
          message:
            'Locate by a role, a label or a test id (getByRole, getByLabel, getByTestId). Text locators break when the copy changes.',
        },
      ],
    },
  },
  {
    // Specs only: the layering rule. Setup files may use `request` to build a client.
    // The selectors catch the usual forms; the test-reviewer agent checks the rest.
    files: ['tests/specs/**/*.spec.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...[
          // page.getByRole(...), row.locator(...), anything.getByText(...)
          'CallExpression[callee.property.name=/^(locator|frameLocator|getBy\\w+|\\$\\$?)$/]',
          // page['getByRole'](...)
          'CallExpression[callee.computed=true][callee.property.value=/^(locator|frameLocator|getBy\\w+|\\$\\$?)$/]',
          // const { getByRole } = page
          'VariableDeclarator > ObjectPattern > Property[key.name=/^(locator|getBy\\w+)$/]',
        ].map((selector) => ({
          selector,
          message: 'Specs must not build locators. Add one to a page object in tests/src/ui/pages.',
        })),
        {
          // page.goto(...)
          selector: "CallExpression[callee.property.name='goto']",
          message: 'Specs must not navigate by hand. Use the open() method of a page object.',
        },
        ...[
          // async ({ request }) => ..., async ({ request: api }) => ...
          "Property[key.name='request']",
          // page.request, context.request, playwright.request
          "MemberExpression[property.name='request']",
          // fetch(...)
          "CallExpression[callee.name='fetch']",
        ].map((selector) => ({
          selector,
          message: 'Specs must not call the API directly. Use a client from tests/src/api/clients.',
        })),
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@playwright/test',
              message: 'Import test and expect from @ui/fixtures or @api/fixtures.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['tests/pipeline/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['scripts/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },
  {
    files: ['**/*.mjs', '**/*.js'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      globals: globals.node,
    },
  },
  prettier,
);
