// TIER2-A 2026-12-09: mergeDefaults never hands out an id twice. A browser card on id 26 plus two NEW
// defaults 26 and 27 used to give [26 mine], [27 d26], [27 d27] - every handler matches by id, so a Pass
// recorded on both, Delete removed both, and the next load's text dedupe dropped one for good.
// Same file in fufu-spaced-rep and andrew-spaced-rep. Run: node --test test-default-ids-unique.js
process.env.TZ = 'America/New_York';
const assert = require('assert');
const test = require('node:test');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const body = html.slice(html.indexOf('function mergeDefaults('), html.indexOf('function nextId('));
// eslint-disable-next-line no-new-func
const mk = (defaults) => new Function('DEFAULT_QUESTIONS', body + '\nreturn mergeDefaults;')(defaults);

const card = (id, question, dateAdded) => ({ id, kind: 'problem', tags: [], source: '', question,
  notes: '', solution: '', dateAdded, attempts: [] });

test('two new defaults behind a browser card on the first id get unique ids', () => {
  const mine = card(26, 'my own card', '2026-11-20');
  const out = mk([card(26, 'd26', '2026-12-09'), card(27, 'd27', '2026-12-09')])([mine]);
  const ids = out.map((q) => q.id);
  assert.strictEqual(out.length, 3);
  assert.strictEqual(new Set(ids).size, 3, `duplicate ids: ${JSON.stringify(ids)}`);
  assert.deepStrictEqual(out[0], mine);
});

test('stable over a reload', () => {
  const defs = [card(26, 'd26', '2026-12-09'), card(27, 'd27', '2026-12-09')];
  const once = mk(defs)([card(26, 'my own card', '2026-11-20')]);
  const twice = mk(defs)(once);
  assert.deepStrictEqual(twice.map((q) => [q.id, q.question]), once.map((q) => [q.id, q.question]));
});

test('no collision: ids are untouched', () => {
  const out = mk([card(1, 'a', '2026-01-01'), card(2, 'b', '2026-01-01')])([card(1, 'a', '2026-01-01')]);
  assert.deepStrictEqual(out.map((q) => q.id), [1, 2]);
});
