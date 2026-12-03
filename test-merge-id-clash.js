// S6-a (bench ta1, 2026-12-03): mergeQuestions paired cards by id alone. Two devices that each
// added a card in the browser give both the same next id (nextId = max id + 1); the merge then kept
// this device's card, dropped the other copy's card and folded its attempts into the wrong card.
// Now an id match counts only for the same card (same text, or same / missing dateAdded), unpaired
// cards are matched by text, and a leftover card whose id is taken gets a new id.
// Run: node --test test-merge-id-clash.js
const assert = require('assert');
const test = require('node:test');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const block = html.match(/\/\/ ---- pure: mergeQuestions ----([\s\S]*?)\/\/ ---- end pure mergeQuestions ----/);
// eslint-disable-next-line no-new-func
const lib = new Function(block[1] + '\nreturn { mergeQuestions };')();

const base = { id: 25, question: 'base', attempts: [{ date: '2026-11-26', result: 'pass' }] };
const X = { id: 26, question: 'X card', dateAdded: '2026-11-30', attempts: [{ date: '2026-11-30', result: 'pass', at: 1 }, { date: '2026-12-02', result: 'fail', at: 3 }] };
const Y = { id: 26, question: 'Y card', dateAdded: '2026-12-01', attempts: [{ date: '2026-12-01', result: 'pass', at: 2 }] };
const texts = (qs) => qs.map((q) => q.question).sort();

test('two cards added on two devices with the same id are both kept, attempts not mixed', () => {
  const out = lib.mergeQuestions([base, Y], [base, X]);
  assert.deepStrictEqual(texts(out), ['X card', 'Y card', 'base']);
  const y = out.find((q) => q.question === 'Y card');
  const x = out.find((q) => q.question === 'X card');
  assert.deepStrictEqual(y.attempts.map((a) => a.date), ['2026-12-01']);
  assert.deepStrictEqual(x.attempts.map((a) => a.date), ['2026-11-30', '2026-12-02']);
  assert.strictEqual(new Set(out.map((q) => q.id)).size, out.length, 'ids unique');
});

test('the copies converge: merging back the other way adds no duplicate', () => {
  const onB = lib.mergeQuestions([base, Y], [base, X]);          // B writes this to GitHub
  const onA = lib.mergeQuestions([base, X], onB);                // A loads it over its own copy
  assert.deepStrictEqual(texts(onA), ['X card', 'Y card', 'base']);
  const again = lib.mergeQuestions(onB, onA);
  assert.deepStrictEqual(texts(again), ['X card', 'Y card', 'base']);
});

test('an edited card (same id and dateAdded, new text) is still one card', () => {
  const edited = { ...X, question: 'X card, reworded', attempts: [{ date: '2026-12-03', result: 'pass', at: 4 }] };
  const out = lib.mergeQuestions([base, edited], [base, X]);
  assert.strictEqual(out.length, 2);
  assert.strictEqual(out[1].question, 'X card, reworded');
  assert.deepStrictEqual(out[1].attempts.map((a) => a.date), ['2026-11-30', '2026-12-02', '2026-12-03']);
});

test('cards with no dateAdded still pair by id (legacy data)', () => {
  const out = lib.mergeQuestions([{ id: 1, question: 'a', attempts: [] }], [{ id: 1, question: 'b', attempts: [{ date: '2026-01-01', result: 'pass' }] }]);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].attempts.length, 1);
});
