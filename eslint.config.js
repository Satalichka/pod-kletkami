// Lint for «Под клетками»: catches undeclared names, writes to imports and dead code after refactors.
// Run: npx eslint@9 .   (no install needed beyond eslint itself; the globals the game uses are listed here)
const ro = names => Object.fromEntries(names.split(' ').map(n => [n, 'readonly']));
const browser = ro('window document navigator localStorage matchMedia getComputedStyle requestAnimationFrame cancelAnimationFrame ' +
  'setTimeout clearTimeout setInterval clearInterval addEventListener performance console Image Worker URL ResizeObserver ' +
  'AudioContext PointerEvent Event HTMLElement URLSearchParams location');
const node = ro('process console URL setTimeout clearTimeout');
export default [
  {ignores:['tools/render/**']},
  {
    files:['src/**/*.js'],
    languageOptions:{ecmaVersion:2023, sourceType:'module', globals:browser},
    rules:{'no-undef':'error', 'no-import-assign':'error', 'no-redeclare':'error', 'no-unused-vars':['warn', {args:'none'}], 'no-dupe-keys':'error', 'no-unreachable':'error'}
  },
  {files:['src/gen-worker.js'], languageOptions:{globals:{...browser, self:'readonly'}}},
  {files:['tools/tests/**/*.js'], languageOptions:{ecmaVersion:2023, sourceType:'module', globals:node}}
];
