import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'coverage/', 'playwright-report/', 'test-results/'] },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json', './tsconfig.node.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-console': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },
  {
    files: ['src/**/*.tsx'],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    // Simulation and rendering must stay independent from React and the UI layer.
    files: ['src/{game,scenes,data,utils}/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-dom', 'react-dom/*'],
              message: 'The game layer is React-free.',
            },
            {
              group: ['**/ui/**', '**/app/**'],
              message: 'The game layer must not depend on UI/app.',
            },
          ],
        },
      ],
    },
  },
  {
    // What both ends of a connection agree on belongs to neither of them.
    files: ['shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!\\./)', message: 'shared/ may only import from itself.' }] },
      ],
    },
  },
  {
    // The server of the rooms runs without the game, and the game without the server.
    files: ['server/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/src/**'], message: 'The server does not know the game.' }] },
      ],
    },
  },
  {
    files: ['src/net/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\./|(\\.\\./){2}shared/)',
              message: 'The connection only knows shared/: neither the game nor the UI.',
            },
          ],
        },
      ],
    },
  },
  {
    // The UI only sees the status and controls contracts, never engine internals.
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*'], message: 'The UI layer must not touch Three.js.' },
            {
              regex:
                '/(game|scenes|net)/(?!(GameStatus|GameplayHud|CompassView|ProgressView|CompanyView|input/VirtualControls)$)',
              message:
                'The UI may only import the GameStatus, GameplayHud, CompassView, ProgressView, CompanyView and VirtualControls contracts.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    // Drives a browser: the functions it hands to the page run in there.
    files: ['scripts/measure-performance.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  prettier,
);
