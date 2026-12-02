import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'out/**', 'node_modules/**', '.vscode-test/**', '.vscode-test-web/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    rules: {
      // from the old .eslintrc.json
      curly: 'warn',
      eqeqeq: 'warn',
      'no-throw-literal': 'warn',
      // old code
      'no-var': 'off',
      'prefer-const': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
);
