// TIER2-A items 1-4 2026-12-09 (Andrew "defaults"): undo marker, editedAt merge, built-in card edit,
// save queue + adoptMerged, import merges by card. Each test fails on the code before that change.
// Run: node --test test-tier2a-sync.js
const assert = require('assert');
const test = require('node:test');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const block = html.match(/\/\/ ---- pure: mergeQuestions ----([\s\S]*?)\/\/ ---- end pure mergeQuestions ----/)[1];
const names = ['mergeQuestions', 'liveAttempts', 'undoLastAttempt', 'importMerge', 'adoptMerged', 'makeSerialQueue', 'isBuiltInCard', 'BUILTIN_FIELDS'];
// eslint-disable-next-line no-new-func
const lib = new Function(block + '\nreturn {' + names.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};')();
const has = (n) => assert.ok(lib[n], `${n} missing (old code)`);

// ---- item 1: undo sticks across devices ----
test('item 1: an undone attempt stays undone after merging with the other copy', () => {
  has('undoLastAttempt'); has('liveAttempts');
  const other = { id: 1, question: 'q', attempts: [{ date: '2026-12-01', result: 'pass', at: 10 }, { date: '2026-12-09', result: 'pass', at: 20 }] };
  const mine = lib.undoLastAttempt(other, 30);
  assert.deepStrictEqual(lib.liveAttempts(mine.attempts).map((a) => a.date), ['2026-12-01']);
  // merged either way round, the newer stamp (the undo) wins
  for (const out of [lib.mergeQuestions([mine], [other]), lib.mergeQuestions([other], [mine])]) {
    assert.deepStrictEqual(lib.liveAttempts(out[0].attempts).map((a) => a.date), ['2026-12-01']);
  }
});

test('item 1: a later Pass on the same day beats the undo marker; undo skips existing markers', () => {
  const q = { id: 1, question: 'q', attempts: [{ date: '2026-12-01', result: 'pass' }, { date: '2026-12-09', result: 'fail', at: 5 }] };
  const u1 = lib.undoLastAttempt(q, 6);
  const u2 = lib.undoLastAttempt(u1, 7);  // second undo removes the 12-01 one, unstamped
  assert.strictEqual(lib.liveAttempts(u2.attempts).length, 0);
  assert.ok(u2.attempts[0].at > 0, 'marker is stamped so it beats the unstamped original');
  const redo = { ...u2, attempts: [u2.attempts[0], { date: '2026-12-09', result: 'pass', at: 9 }] };
  const out = lib.mergeQuestions([redo], [u2]);
  assert.deepStrictEqual(lib.liveAttempts(out[0].attempts).map((a) => a.result), ['pass']);
});

test('item 1: liveAttempts reads old string attempts and unmarked data unchanged', () => {
  assert.deepStrictEqual(lib.liveAttempts(['2026-03-29', { date: '2026-04-01', result: 'fail' }]),
    [{ date: '2026-03-29', result: 'pass' }, { date: '2026-04-01', result: 'fail' }]);
});

// ---- item 2: newer edit wins ----
test('item 2: the newer editedAt wins the card text, either way round; attempts still union', () => {
  const old = { id: 3, question: 'old text', dateAdded: '2026-12-01', attempts: [{ date: '2026-12-01', result: 'pass', at: 1 }] };
  const edited = { ...old, question: 'new text', editedAt: 100, attempts: [{ date: '2026-12-02', result: 'pass', at: 2 }] };
  const a = lib.mergeQuestions([old], [edited]);   // device with the old text merging the edit
  assert.strictEqual(a[0].question, 'new text');
  assert.strictEqual(a[0].attempts.length, 2);
  const b = lib.mergeQuestions([edited], [old]);
  assert.strictEqual(b[0].question, 'new text');
});

test('item 2: no stamps on either copy - local wins exactly as before', () => {
  const out = lib.mergeQuestions([{ id: 1, question: 'L', attempts: [] }], [{ id: 1, question: 'R', attempts: [] }]);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].question, 'L');
});

test('item 2: built-in cards are recognised; a browser card on a default id is not', () => {
  has('isBuiltInCard');
  const defs = [{ id: 5, question: 'Default Q', dateAdded: '2026-03-01' }];
  assert.ok(lib.isBuiltInCard({ id: 5, question: 'Default Q', dateAdded: '2026-03-01' }, defs));
  assert.ok(lib.isBuiltInCard({ id: 9, question: 'Default Q' }, defs));
  assert.ok(!lib.isBuiltInCard({ id: 5, question: 'Mine', dateAdded: '2026-12-01' }, defs));
  assert.ok(lib.BUILTIN_FIELDS.includes('question') && !lib.BUILTIN_FIELDS.includes('title'));
});

test('item 2: commitEdit stamps editedAt and refuses built-in text edits', () => {
  const ce = html.slice(html.indexOf('const commitEdit'), html.indexOf('const doExport'));
  assert.match(ce, /editedAt: Date\.now\(\)/);
  assert.match(ce, /built-in card: edit it in Claude Code/);
});

// ---- item 3: queued saves, merge into current ----
test('item 3: a click made during the save round trip survives adopting the merged list', () => {
  has('adoptMerged');
  const sent = [{ id: 1, question: 'a', attempts: [{ date: '2026-12-09', result: 'pass', at: 1 }] }, { id: 2, question: 'b', attempts: [] }];
  const written = [{ ...sent[0], attempts: [{ date: '2026-12-08', result: 'pass', at: 0.5 }, ...sent[0].attempts] }, sent[1]];
  const current = [sent[0], { id: 2, question: 'b', attempts: [{ date: '2026-12-09', result: 'fail', at: 3 }] }];
  const out = lib.adoptMerged(current, sent, written);
  assert.deepStrictEqual(out[1].attempts.map((a) => a.result), ['fail'], 'click on card 2 kept');
  assert.strictEqual(out[0].attempts.length, 2, 'other device attempt adopted');
});

test('item 3: a card deleted during the round trip stays deleted', () => {
  const sent = [{ id: 1, question: 'a', attempts: [] }, { id: 2, question: 'b', attempts: [] }];
  const out = lib.adoptMerged([sent[0]], sent, sent);
  assert.deepStrictEqual(out.map((q) => q.id), [1]);
});

test('item 3: saves run one at a time, in order, and a failure does not stop the next', async () => {
  has('makeSerialQueue');
  const q = lib.makeSerialQueue();
  const log = [];
  let running = 0;
  const job = (n, fail) => async () => {
    running++; assert.strictEqual(running, 1, 'overlap');
    await new Promise((r) => setTimeout(r, 5 - n));
    log.push(n); running--;
    if (fail) throw new Error('x');
  };
  await Promise.allSettled([q(job(1)), q(job(2, true)), q(job(3))]);
  assert.deepStrictEqual(log, [1, 2, 3]);
  assert.match(html, /saveQueueRef\.current\(\(\) => saveNow\(\)\)/);
});

// ---- item 4: import merges by card ----
test('item 4: importing an export restores the attempts of cards already present', () => {
  has('importMerge');
  const cur = [{ id: 1, question: 'a', attempts: [{ date: '2026-12-09', result: 'pass', at: 5 }] }];
  const exp = [{ id: 1, question: 'a', attempts: [{ date: '2026-11-01', result: 'pass' }, { date: '2026-11-04', result: 'fail' }] }, { id: 7, question: 'new', attempts: [] }];
  const out = lib.importMerge(cur, exp);
  assert.strictEqual(out.length, 2);
  assert.deepStrictEqual(out[0].attempts.map((a) => a.date), ['2026-11-01', '2026-11-04', '2026-12-09']);
});

test('item 4: a card with no attempts field is read as none, not a crash', () => {
  const out = lib.importMerge([{ id: 1, question: 'a', attempts: [] }], [{ id: 2, question: 'b' }, { id: 3, question: 'c', attempts: ['2026-01-01'] }]);
  assert.deepStrictEqual(out.map((q) => q.attempts.length), [0, 0, 1]);
  assert.deepStrictEqual(out[2].attempts[0], { date: '2026-01-01', result: 'pass' });
});
