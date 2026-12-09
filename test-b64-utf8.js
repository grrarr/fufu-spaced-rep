// TIER2-A 2026-12-09: ghFetch decodes GitHub's base64 as UTF-8 (b64ToUtf8), the inverse of ghWrite's
// btoa(unescape(encodeURIComponent(...))). Plain atob() read the bytes as Latin-1: on the live data file it
// changed 507 of 588 challenges ("x" sign -> "A~" + a control char), which the load merge then adopted and saved back.
// Same file in fufu-daily-challenges, fufu-spaced-rep and andrew-spaced-rep. Run: node --test test-b64-utf8.js
const assert = require('assert');
const test = require('node:test');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const start = html.indexOf('function b64ToUtf8(');
const end = html.indexOf('async function ghFetch(', start);

test('helper present and used by ghFetch', () => {
  assert.ok(start > 0 && end > start, 'b64ToUtf8 must sit just before ghFetch');
  const fetchBody = html.slice(end, html.indexOf('\n}', end) > 0 ? html.indexOf('ghWrite', end) : end + 2000);
  assert.ok(/JSON\.parse\(b64ToUtf8\(d\.content\)\)/.test(fetchBody), 'ghFetch must decode with b64ToUtf8');
  assert.ok(!/JSON\.parse\(atob\(/.test(html), 'no raw atob() decode left');
});

test('round-trips non-ASCII exactly as ghWrite encodes it', () => {
  // eslint-disable-next-line no-new-func
  const b64ToUtf8 = new Function(html.slice(start, end) + '\nreturn b64ToUtf8;')();
  const data = { items: [{ id: 1, question: '3 × 4 ’quoted’ café ≤ π' }] };
  const s = JSON.stringify(data, null, 2);
  const enc = btoa(unescape(encodeURIComponent(s)));            // ghWrite's encoding
  const wrapped = enc.replace(/(.{60})/g, '$1\n');              // GitHub wraps its base64 at 60 chars
  assert.deepStrictEqual(JSON.parse(b64ToUtf8(wrapped)), data);
  assert.notDeepStrictEqual(JSON.parse(atob(enc)), data);      // the old decode garbled it (test has power)
});
