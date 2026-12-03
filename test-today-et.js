// Pins the Eastern filename date of export-questions.js (UTC-date sweep, 2026-11-17).
// 2026-11-17 23:30 ET == 2026-11-18 04:30Z -> the export must be named 2026-11-17.
// Run: node test-today-et.js
const assert = require('assert');
const test = require('node:test');
const { todayET } = require('./export-questions');

// node:test wrapper (2026-11-18) so job-health's tests-fufu-spaced-rep row (node --test) gets a verdict;
// `node test-today-et.js` still runs it.
test('export-questions todayET is the Eastern date', () => {

  const pinned = new Date('2026-11-18T04:30:00Z');
  assert.strictEqual(pinned.toISOString().slice(0, 10), '2026-11-18'); // the old shape: wrong day
  assert.strictEqual(todayET(pinned), '2026-11-17');
  assert.strictEqual(todayET(new Date('2026-11-18T05:00:00Z')), '2026-11-18');
  console.log('ok test-today-et');
});
