// Pins export-questions.js extractArrayText: brackets inside question text and comments must not
// move the end of the DEFAULT_QUESTIONS array (found 2026-11-25; the old depth count ignored strings,
// so a question saying "(0, 1]" or "[asy]" made the export die in eval).
// Run: node --test   (or: node test-extract-array.js). Synthetic pages only, index.html is not read.
const assert = require('assert');
const test = require('node:test');
const { extractArrayText } = require('./export-questions');

const page = body => `<html><script>\nconst X = [1, 2];\nconst DEFAULT_QUESTIONS = ${body};\nconst AFTER = [9];\n</script></html>`;
const parse = body => eval(extractArrayText(page(body)));

test('plain array with nested arrays, unquoted keys and a trailing comma', () => {
  const q = parse("[\n  { id: 'a', tags: ['x', 'y'], attempts: [] },\n  { id: 'b', tags: [], },\n]");
  assert.deepStrictEqual(q.map(x => x.id), ['a', 'b']);
  assert.deepStrictEqual(q[0].tags, ['x', 'y']);
});

test('a closing bracket inside a string does not end the array early', () => {
  const q = parse("[{ id: 'a', question: 'x in the interval (0, 1]' }, { id: 'b', question: \"y] z\" }]");
  assert.strictEqual(q.length, 2);
  assert.strictEqual(q[0].question, 'x in the interval (0, 1]');
});

test('an opening bracket inside a string does not run the scan past the array', () => {
  const text = extractArrayText(page("[{ id: 'a', question: '[asy] draw [0, 1)' }]"));
  assert.ok(text.endsWith("}]"));
  assert.ok(!text.includes('AFTER'));
  assert.strictEqual(eval(text)[0].question, '[asy] draw [0, 1)');
});

test('escaped quotes, template literals and comments are skipped', () => {
  const q = parse("[\n  // was: [old]\n  { id: 'a', question: 'it\\'s ] here' }, /* ] */\n  { id: 'b', solution: `line 1\n] line 2 'q'` },\n]");
  assert.deepStrictEqual(q.map(x => x.id), ['a', 'b']);
  assert.strictEqual(q[0].question, "it's ] here");
  assert.ok(q[1].solution.includes('] line 2'));
});

test('missing array or missing close is an error, not a silent empty export', () => {
  assert.throws(() => extractArrayText('<html></html>'), /not found/);
  assert.throws(() => extractArrayText("const DEFAULT_QUESTIONS = [{ id: 'a' }"), /no closing/);
});
