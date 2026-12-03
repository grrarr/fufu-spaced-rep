// FT-A10 (fufu-tools-audit 2026-11-18): the Math Kangaroo capture snippet (step 2 of
// math-kangaroo-review-procedure.md) keyed each question by the FIRST number in document.title, so a
// title leading with a year would make every capture overwrite the last. Now: "Question N" in the
// title wins, and a capture whose key already holds a DIFFERENT question is refused loudly.
// The snippet is run straight out of the .md against a stub document / localStorage (no browser).
// Run: node --test test-mk-capture-key.js   (also: node test-mk-capture-key.js)
const assert = require('assert');
const test = require('node:test');
const fs = require('fs');
const path = require('path');

const md = fs.readFileSync(path.join(__dirname, 'math-kangaroo-review-procedure.md'), 'utf8');
const step2 = md.split('### 2.')[1] || '';
const snippet = (step2.match(/```js\n([\s\S]*?)```/) || [])[1];

function el(text) {
  return { innerText: text, querySelector: () => null, querySelectorAll: () => [], classList: { contains: () => false } };
}

function capture(title, qText, store) {
  const document = {
    title,
    images: [],
    querySelectorAll: (sel) => (sel === 'div,p,span,td' ? [el(qText)] : []),
  };
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  };
  // eslint-disable-next-line no-new-func
  return new Function('document', 'localStorage', 'return ' + snippet.trim())(document, localStorage);
}

const Q1 = 'How many triangles are in the figure shown below?';
const Q2 = 'What is the smallest number of coins needed here?';

test('snippet found in the procedure', () => { assert.ok(snippet && snippet.includes('mk_capture')); });

test('2026 title format: first number keys the question (unchanged)', () => {
  const store = {};
  assert.match(capture('Question 5 of 24', Q1, store), /^captured Q5 /);
  assert.match(capture('Question 7 of 24', Q2, store), /^captured Q7 /);
  assert.deepStrictEqual(Object.keys(JSON.parse(store.mk_capture)).sort(), ['5', '7']);
});

test('"Question N" in the title wins over a leading year', () => {
  const store = {};
  assert.match(capture('Math Kangaroo 2026 - Question 3', Q1, store), /^captured Q3 /);
});

test('a key collision with a different question is refused, the first capture is kept', () => {
  const store = {};
  assert.match(capture('2026 Level 5 test - 1', Q1, store), /^captured Q2026 /);
  const out = capture('2026 Level 5 test - 2', Q2, store);
  assert.match(out, /^NOT CAPTURED/);
  assert.strictEqual(JSON.parse(store.mk_capture)['2026'].qText, Q1);
});

test('re-capturing the same question is allowed', () => {
  const store = {};
  capture('Question 4', Q1, store);
  assert.match(capture('Question 4', Q1, store), /^captured Q4 /);
});
