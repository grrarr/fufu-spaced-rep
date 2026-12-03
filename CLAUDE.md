# Fufu Spaced Rep — Claude Code Context

## What this is

A spaced repetition tracker for math problems that Christopher ("Fufu") partially understands. Single HTML file hosted on GitHub Pages. Two users: Andrew (dad) and occasionally a math tutor.

**App URL**: https://grrarr.github.io/fufu-spaced-rep/
**Repo**: https://github.com/grrarr/fufu-spaced-rep
**Source**: `index.html` (single file — React + Babel standalone, localStorage for persistence)

## Primary task: Adding questions

Most sessions here are "add to spaced rep: [topic]". The workflow:

1. Andrew describes a topic/problem — often vague, like "add something about nCk combinations"
2. **Draft the full question** with 2-3 numerical examples + notes + solution
3. **Show Andrew for approval** before editing anything
4. Surgically edit `index.html` - insert a new entry into the `DEFAULT_QUESTIONS` array. Number its `id` after the largest id in BOTH `DEFAULT_QUESTIONS` and the GitHub `data/progress.json` (cards added in the browser live only there; D336)
5. `git commit` with a descriptive message + `git push`
6. Live on GitHub Pages in ~30 seconds

### Question format in DEFAULT_QUESTIONS:

```js
{
  id: N,  // increment from last entry
  kind: "problem",  // or "concept"
  tags: [],
  source: "",       // e.g. "AMC 8 2025 Q8"
  question: "Full problem text with \\n for line breaks.\\n\\nExample 1: ...\\nExample 2: ...",
  notes: "Why this was added, what concept it tests, what Christopher struggled with.",
  solution: "Worked solutions for each example.",
  dateAdded: "YYYY-MM-DD",  // today's date
  attempts: [{ date: "YYYY-MM-DD", result: "pass" }],  // today's date (first attempt); a bare date string is the legacy form (read as a pass)
},
```

### What makes a good question:

- **Self-contained** — full problem description, not just a topic name
- **2-3 numerical examples** — concrete, not abstract
- **Notes explain the why** — what triggered adding this, common mistakes
- **Solution is complete** — worked step-by-step for each example

## App architecture (for feature changes)

- Single `index.html` file — React 18 + Babel standalone via CDN
- `window.storage` shim wraps `localStorage` (originally built for Claude artifacts)
- Storage keys (DO NOT CHANGE): `fufu-spaced-rep-v1`, `fufu-spaced-rep-v1-backup`, `fufu-last-exported`
- On load: tries primary storage → backup → merges `DEFAULT_QUESTIONS` (by id first, then trimmed question text)
- `mergeDefaults` also backfills missing fields (e.g., solution) onto existing questions
- Save wipe guard: never overwrites N questions with 0
- Spacing schedule (`getInterval`, by the streak of consecutive passes at the end): 0-1 -> 3d, 2 -> 7d, 3 -> 14d, 4+ -> 30d; a failed last attempt -> due again at once
- GitHub sync: `ghFetch` handles files >1MB via `download_url` fallback (GitHub Contents API returns `content: null` for large files)
- Two copies are MERGED, never one dropped (FT-A3/A4, 2026-11-25): load folds this device's localStorage into the GitHub copy, and a save with no loaded sha or a 409 re-reads GitHub, merges and retries once (`mergeQuestions`: every attempt kept, one per card per day, newest `at` stamp wins). A card deleted on one device can come back from the other copy.
- New day (FT-A2): a tab open past midnight ET reloads itself when the add-card form is empty, else shows a "New day - reload" banner. Tests: `node --test test-ft-a234.js`.

## Rules

- **At the start of every session, display the app URL**: https://grrarr.github.io/fufu-spaced-rep/
- **Be autonomous** — don't ask for confirmation on commits, pushes, file edits, or routine operations. Just do them. The only checkpoint is showing the drafted question for approval before editing `index.html`.
- **Always show the drafted question for approval before editing the file**
- **Always include a solution field** on new questions
- **Always `git push` after committing** — the app is served from GitHub Pages
- **Never edit storage keys** — they must stay identical across versions
- The `DEFAULT_QUESTIONS` array is the rebuild safety net — it must be easy to find at the top of the file
- Questions added via browser UI only persist in localStorage (not in git) — prefer adding via Claude Code

## Other files

- `WORKFLOW.md` — user-facing guide for what to do where (browser vs Claude Code vs Claude Chat)
- `CHAT_CONTEXT.md` — context doc for Claude Chat sessions (tutoring). Chat drafts questions, Claude Code adds them.
- [`math-kangaroo-review-procedure.md`](math-kangaroo-review-procedure.md) — how to export Christopher's wrong Math Kangaroo questions from `mathkangaroo.oasis-lms.com` into clean + marked PDFs (uses Claude in Chrome + in-page JS to bypass blank-print and CORS-tainted images). Follow this when Andrew asks to print/save wrong questions from a Math Kangaroo test.

## Student context

Christopher is preparing for AMC 8 math competitions. See `christopher_amc8_math_reference.md` and `andrew_christopher_knowledge_doc_v3.md` in `C:\Dropbox\active\_projects_claude\fufu math\` for full student context.

## Pending / TODO / Future / Backlog / Deferred / Later

- (none)
