// HOLD (vo FU-S1, 2026-12-02): a DEFAULT_QUESTIONS card must not take over a browser-added card that
// happens to have the same id. Browser cards get nextId() = max id + 1; Claude Code numbers a new
// default "increment from last entry" of DEFAULT_QUESTIONS - so both can be N. mergeDefaults matched
// by id first and overwrote the browser card's question / solution / notes with the default's: the
// browser card's text was lost for good and its attempts were credited to the new default.
// Now an id match counts only when the dates added agree (or the text is the same, or a date is
// missing); otherwise the browser card is kept as is and the default is appended under a fresh id.
// Run: node --test test-default-id-collision.js
process.env.TZ = 'America/New_York';
const assert = require('assert');
const test = require('node:test');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const body = html.slice(html.indexOf('function mergeDefaults('), html.indexOf('function nextId('));
// eslint-disable-next-line no-new-func
const mk = (defaults) => new Function('DEFAULT_QUESTIONS', body + '\nreturn mergeDefaults;')(defaults);

const def = { id: 26, kind: 'problem', tags: [], source: 'AMC 8', question: 'default text', notes: 'dn',
  solution: 'ds', dateAdded: '2026-12-02', attempts: [{ date: '2026-12-02', result: 'pass' }] };

test('a browser card with the same id but another date keeps its text and attempts', () => {
  const mine = { id: 26, kind: 'problem', tags: [], source: '', question: 'my own card', notes: 'mn',
    solution: 'ms', dateAdded: '2026-11-20', attempts: [{ date: '2026-11-20', result: 'pass' }, { date: '2026-11-23', result: 'fail' }] };
  const out = mk([def])([mine]);
  assert.strictEqual(out.length, 2);
  assert.deepStrictEqual(out[0], mine);
  assert.strictEqual(out[1].question, 'default text');
  assert.strictEqual(out[1].id, 27);
  assert.deepStrictEqual(out[1].attempts, def.attempts);
});

test('the same default whose text Claude Code edited still matches by id', () => {
  const stored = { ...def, question: 'old default text', attempts: [{ date: '2026-12-02', result: 'fail' }] };
  const out = mk([def])([stored]);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].question, 'default text');
  assert.deepStrictEqual(out[0].attempts, [{ date: '2026-12-02', result: 'fail' }]);
});

test('stable over a reload: the default saved under its fresh id is matched by text next time', () => {
  const mine = { id: 26, question: 'my own card', dateAdded: '2026-11-20', attempts: [] };
  const once = mk([def])([mine]);
  const twice = mk([def])(once);
  assert.deepStrictEqual(twice.map((q) => [q.id, q.question]), [[26, 'my own card'], [27, 'default text']]);
});
