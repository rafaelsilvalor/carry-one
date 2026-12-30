import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const outsideCore = [
  { group: ['react', 'react/*', 'react-dom', 'react-dom/*'], message: 'src/core/ must not know React.' },
  { group: ['**/ui/**', '**/storage/**'], message: 'src/core/ must not import ui or storage.' },
  { group: ['**/*.css'], message: 'src/core/ must not know the screen.' },
];
const zod = { group: ['zod', 'zod/*'], message: 'Only src/core/scenario/ may use Zod.' };

const browserGlobals = ['window', 'document', 'navigator', 'localStorage', 'indexedDB', 'fetch', 'performance'].map(
  (name) => ({ name, message: 'src/core/ must run without a browser.' }),
);

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'test-results', '.agents', '.claude'] },
  js.configs.recommended,
  tseslint.configs.strict,
  { files: ['**/*.{js,mjs}'], languageOptions: { globals: globals.node } },
  { files: ['offline/worker.js'], languageOptions: { globals: { ...globals.serviceworker, __FILES__: 'readonly', __MUSIC__: 'readonly' } } },
  { files: ['src/ui/**/*.{ts,tsx}'], ...reactHooks.configs.flat.recommended },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...outsideCore, zod] }],
      'no-restricted-globals': [
        'error',
        ...browserGlobals,
        { name: 'Date', message: 'Pass the time in as a parameter.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Pass a seed in as a parameter.' },
      ],
    },
  },
  {
    files: ['src/core/scenario/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: outsideCore }] },
  },
);
