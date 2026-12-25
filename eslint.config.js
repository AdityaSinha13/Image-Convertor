import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
  {
    ignores: [
      'assets/**',
      'embed/**',
      'v2/**',
      'sw.js',
      '**/dist',
      '**/dist-*',
      '**/node_modules',
      '**/playwright-report',
      '**/test-results',
      'tools/.*',
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-non-null-assertion': 'off',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  { files: ['apps/api/**'], rules: { 'no-console': ['error', { allow: ['info', 'warn', 'error'] }] } },
  { files: ['apps/web/src/**/*.{ts,tsx}'], ...hooks.configs.flat['recommended-latest'] },
  {
    files: ['tools/**', '**/*.mjs', '**/*.config.{js,ts}', '**/build.mjs'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },
  // The comparison tools run part of their code inside pages, where 2.0 keeps its functions as globals
  { files: ['tools/parity.mjs', 'tools/speed.mjs', 'apps/web/public/embed/*.js'], rules: { 'no-undef': 'off' } },
  // No module of the engine may reach for the interface
  {
    files: ['packages/image-engine/src/**'],
    rules: {
      '@typescript-eslint/triple-slash-reference': ['error', { path: 'always' }],
      'no-restricted-imports': ['error', { patterns: ['react*', 'zustand*', '@/*', '@pixelvolt/*'] }],
    },
  },
);
