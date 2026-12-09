// Pins the review SCHEDULE and the load/save safety nets of index.html (vo pass 3, 2026-12-02):
// getInterval (streak -> days), getDue (streak counted from the end, a fail -> due at once, legacy
// string attempts = passes), daysBetween across DST / month / year ends, mergeDefaults (a stored
// card keeps its attempts while its text follows DEFAULT_QUESTIONS), and storageLoad / storageSave
// (backup fallback, never overwrite N cards with 0). These decide which cards Christopher sees and
// whether his progress survives a load.
// The functions are evaluated straight from index.html (the slice from `const daysBetween` to
// `async function ghFetch(`) with TODAY, DEFAULT_QUESTIONS and window.storage injected - no browser,
// no network. Run: node --test test-schedule.js   (also: node test-schedule.js)
process.env.TZ = 'America/New_York';   // the app's zone; daysBetween must not depend on it
const assert = require('assert');
const test = require('node:test');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const from = html.indexOf('const daysBetween = ');
const to = html.indexOf('async function ghFetch(');
// TIER2-A item 1 2026-12-09: getDue now reads liveAttempts from the pure mergeQuestions block
const pureBlock = html.match(/\/\/ ---- pure: mergeQuestions ----([\s\S]*?)\/\/ ---- end pure mergeQuestions ----/)[1];

function load({ today = '2026-12-02', defaults = [], storage = {} } = {}) {
  const sets = [];
  const window = {
    storage: {
      get: async (k) => (k in storage ? { value: storage[k] } : null),
      set: async (k, v) => { sets.push([k, v]); storage[k] = v; },
    },
  };
  // eslint-disable-next-line no-new-func
  const lib = new Function('TODAY', 'DEFAULT_QUESTIONS', 'window', 'STORAGE_KEY', 'BACKUP_KEY',
    pureBlock + html.slice(from, to) +
    '\nreturn { daysBetween, getInterval, getDue, mergeDefaults, nextId, storageLoad, storageSave };')(
    today, defaults, window, 'fufu-spaced-rep-v1', 'fufu-spaced-rep-v1-backup');
  return Object.assign(lib, { sets, storage });
}

const pass = (date) => ({ date, result: 'pass' });
const fail = (date) => ({ date, result: 'fail' });
const card = (attempts) => ({ id: 1, question: 'q', attempts });

test('slice markers present', () => {
  assert.ok(from > 0 && to > from, 'daysBetween .. ghFetch slice not found in index.html');
});

test('getInterval: streak 0-1 -> 3d, 2 -> 7d, 3 -> 14d, 4+ -> 30d, a fail -> 0', () => {
  const { getInterval } = load();
  assert.deepStrictEqual([0, 1, 2, 3, 4, 9].map((s) => getInterval(s, 'pass')), [3, 3, 7, 14, 30, 30]);
  assert.strictEqual(getInterval(5, 'fail'), 0);
});

test('daysBetween: whole days across DST, month, year and leap-day ends, in either order', () => {
  const { daysBetween } = load();
  assert.strictEqual(daysBetween('2026-03-07', '2026-03-09'), 2);   // spring forward (23h day)
  assert.strictEqual(daysBetween('2026-10-31', '2026-11-02'), 2);   // fall back (25h day)
  assert.strictEqual(daysBetween('2026-12-31', '2027-01-01'), 1);
  assert.strictEqual(daysBetween('2028-02-28', '2028-03-01'), 2);
  assert.strictEqual(daysBetween('2026-12-02', '2026-11-02'), 30);
  assert.strictEqual(daysBetween('2026-11-02', '2026-12-02'), 30);
});

test('getDue: a new card is due; one pass is due again after 3 days, not before', () => {
  const { getDue } = load({ today: '2026-12-02' });
  assert.deepStrictEqual(getDue(card([])), { due: true, ago: null, next: 3 });
  assert.deepStrictEqual(getDue(card([pass('2026-11-30')])), { due: false, ago: 2, next: 3 });
  assert.deepStrictEqual(getDue(card([pass('2026-11-29')])), { due: true, ago: 3, next: 3 });
  assert.deepStrictEqual(getDue(card([pass('2026-12-02')])), { due: false, ago: 0, next: 3 });
});

test('getDue: streak of passes at the END sets the interval; an earlier fail resets it', () => {
  const { getDue } = load({ today: '2026-12-02' });
  const three = [pass('2026-10-01'), pass('2026-10-08'), pass('2026-11-18')];
  assert.deepStrictEqual(getDue(card(three)), { due: true, ago: 14, next: 14 });
  assert.strictEqual(getDue(card([...three.slice(0, 2), pass('2026-11-19')])).due, false);   // 13 days
  const four = [pass('2026-09-01'), ...three.slice(0, 2), pass('2026-11-03')];
  assert.deepStrictEqual(getDue(card(four)), { due: false, ago: 29, next: 30 });
  // pass, pass, pass, FAIL, pass -> streak 1 -> 3 days, not 30
  const reset = [pass('2026-09-01'), pass('2026-09-10'), pass('2026-09-20'), fail('2026-10-01'), pass('2026-11-28')];
  assert.deepStrictEqual(getDue(card(reset)), { due: true, ago: 4, next: 3 });
});

test('getDue: a failed last attempt is due again at once, even the same day', () => {
  const { getDue } = load({ today: '2026-12-02' });
  assert.deepStrictEqual(getDue(card([pass('2026-11-01'), pass('2026-11-10'), fail('2026-12-02')])),
    { due: true, ago: 0, next: 0 });
});

test('getDue: legacy bare-date attempts count as passes', () => {
  const { getDue } = load({ today: '2026-12-02' });
  assert.deepStrictEqual(getDue(card(['2026-11-01', '2026-11-10', '2026-11-20'])), { due: false, ago: 12, next: 14 });
});

const D = (id, question, extra = {}) => ({ id, kind: 'problem', tags: [], source: 'src' + id, question,
  notes: 'n' + id, solution: 's' + id, dateAdded: '2026-01-0' + id, attempts: [pass('2026-01-0' + id)], ...extra });

test('mergeDefaults: a stored card keeps its attempts; its text follows the default (by id)', () => {
  const { mergeDefaults } = load({ defaults: [D(1, 'edited text')] });
  const stored = [{ id: 1, kind: 'problem', question: 'old text', notes: 'old', dateAdded: '2026-01-01',
    attempts: [pass('2026-01-01'), fail('2026-02-01'), pass('2026-03-01')] }];
  const out = mergeDefaults(stored);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].question, 'edited text');
  assert.strictEqual(out[0].notes, 'n1');
  assert.strictEqual(out[0].solution, 's1');                        // solution follows the default
  assert.deepStrictEqual(out[0].tags, []);                          // missing field backfilled
  assert.strictEqual(out[0].dateAdded, '2026-01-01');               // present field kept
  assert.deepStrictEqual(out[0].attempts.map((a) => a.result), ['pass', 'fail', 'pass']);
});

test('mergeDefaults: matched by trimmed text when the id differs; new defaults are appended', () => {
  const { mergeDefaults } = load({ defaults: [D(1, 'alpha'), D(2, 'beta')] });
  const out = mergeDefaults([{ id: 7, question: '  alpha \n', attempts: [fail('2026-05-05')] }]);
  assert.deepStrictEqual(out.map((q) => q.id), [7, 2]);
  assert.deepStrictEqual(out[0].attempts, [fail('2026-05-05')]);
  assert.strictEqual(out[0].notes, 'n1');                           // text match took the default's notes
  assert.deepStrictEqual(out[1].attempts, [pass('2026-01-02')]);
});

test('mergeDefaults: a duplicate question text is dropped, the first (id-matched) one kept', () => {
  const { mergeDefaults } = load({ defaults: [D(1, 'alpha')] });
  const out = mergeDefaults([
    { id: 1, question: 'alpha', attempts: [pass('2026-06-01')] },
    { id: 5, question: 'alpha', attempts: [] },
  ]);
  assert.deepStrictEqual(out.map((q) => q.id), [1]);
  assert.deepStrictEqual(out[0].attempts, [pass('2026-06-01')]);
});

test('storageSave: never overwrites N cards with 0; a normal save writes primary + backup', async () => {
  let s = load();
  await s.storageSave([], 5);
  assert.deepStrictEqual(s.sets, []);
  s = load();
  await s.storageSave([], 0);
  assert.deepStrictEqual(s.sets.map((x) => x[0]), ['fufu-spaced-rep-v1']);   // backup untouched
  s = load();
  const qs = [card([pass('2026-12-01')])];
  await s.storageSave(qs, 1);
  assert.deepStrictEqual(s.sets.map((x) => x[0]), ['fufu-spaced-rep-v1', 'fufu-spaced-rep-v1-backup']);
  assert.deepStrictEqual(JSON.parse(s.storage['fufu-spaced-rep-v1']), qs);
  assert.deepStrictEqual(JSON.parse(s.storage['fufu-spaced-rep-v1-backup']).questions, qs);
});

test('storageLoad: empty or corrupt primary falls back to the backup; string attempts normalised', async () => {
  const backup = JSON.stringify({ questions: [{ id: 3, question: 'mine', attempts: ['2026-11-01', fail('2026-11-05')] }] });
  for (const primary of ['[]', '{not json', undefined]) {
    const storage = { 'fufu-spaced-rep-v1-backup': backup };
    if (primary !== undefined) storage['fufu-spaced-rep-v1'] = primary;
    const out = await load({ storage }).storageLoad();
    assert.deepStrictEqual(out.map((q) => q.id), [3], `primary=${primary}`);
    assert.deepStrictEqual(out[0].attempts, [pass('2026-11-01'), fail('2026-11-05')]);
  }
  // a good primary wins over the backup
  const storage = { 'fufu-spaced-rep-v1': JSON.stringify([{ id: 4, question: 'p', attempts: [] }]),
    'fufu-spaced-rep-v1-backup': backup };
  assert.deepStrictEqual((await load({ storage }).storageLoad()).map((q) => q.id), [4]);
});
