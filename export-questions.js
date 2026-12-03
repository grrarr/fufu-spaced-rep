// Extracts DEFAULT_QUESTIONS from index.html → exports/YYYY-MM-DD.json
// The filename date is the Eastern (America/New_York) calendar date, never the UTC
// date: from 8pm ET toISOString() is already tomorrow (UTC-date sweep, 2026-11-17).
const fs = require('fs');
const path = require('path');

function todayET(d = new Date()) {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
}

// The text of the DEFAULT_QUESTIONS array literal, "[" through its matching "]".
// Brackets inside string literals ('...', "...", `...`) and comments do not count: a question
// that says "the interval (0, 1]" or "[asy]" used to end the scan early or run it past the
// array, and the export died in eval (fixed 2026-11-25; test-extract-array.js).
function extractArrayText(html) {
  const start = html.indexOf('const DEFAULT_QUESTIONS = [');
  if (start === -1) throw new Error('DEFAULT_QUESTIONS not found');
  const arrayStart = html.indexOf('[', start);
  let depth = 0;
  for (let i = arrayStart; i < html.length; i++) {
    const c = html[i];
    if (c === "'" || c === '"' || c === '`') {          // skip a string literal
      for (i++; i < html.length && html[i] !== c; i++) if (html[i] === '\\') i++;
    } else if (c === '/' && html[i + 1] === '/') {      // skip a line comment
      while (i < html.length && html[i] !== '\n') i++;
    } else if (c === '/' && html[i + 1] === '*') {      // skip a block comment
      i = html.indexOf('*/', i + 2);
      if (i === -1) break;
      i++;
    } else if (c === '[') depth++;
    else if (c === ']' && --depth === 0) return html.slice(arrayStart, i + 1);
  }
  throw new Error('DEFAULT_QUESTIONS: no closing "]" found');
}

function main() {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  let arrayText;
  try { arrayText = extractArrayText(html); } catch (e) { console.error(e.message); process.exit(1); }

  // Eval it (it's JS object syntax, not JSON - has unquoted keys, trailing commas)
  const questions = eval(arrayText);

  // Write to exports/YYYY-MM-DD.json
  const today = todayET();
  const outDir = path.join(__dirname, 'exports');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
  const outPath = path.join(outDir, `${today}.json`);
  fs.writeFileSync(outPath, JSON.stringify(questions, null, 2) + '\n');
  console.log(`Exported ${questions.length} questions → exports/${today}.json`);
}

module.exports = { todayET, extractArrayText };
if (require.main === module) main();
