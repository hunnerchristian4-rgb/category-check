# Contributing to category-check

Thanks for helping out. This is a small, zero-dependency library, and the
goal is to keep it that way: easy to audit, easy to vendor, nothing to
install.

## Ground rules

- **Zero dependencies.** Runtime and dev. Tests use Node's built-in test
  runner (`node --test`); please don't add a framework, linter, or build
  step. If a change seems to need one, open an issue first.
- **One implementation.** The logic lives in `src/index.cjs`;
  `src/index.js` is a thin ESM re-export wrapper. Never duplicate logic
  between them. If you add an export, add it to the CJS implementation,
  the ESM wrapper, `src/index.d.ts`, the README, and the export list in
  `test/exports.test.js`.
- **Node ≥ 18** and plain JavaScript that also runs in browsers — no
  Node-only APIs in `src/`.
- **Behavior changes need tests.** Especially around the core rules:
  normalization, the 6+ letter / one-typo tolerance, first-letter
  protection, and the 10/5/2/1 split scores. If you change a rule, say
  why in the PR and update the README table that documents it.

## Getting started

```sh
git clone <your-fork-url>
cd category-check
npm test            # no install step needed
node examples/basic.js
```

## Making a change

1. Fork and create a branch.
2. Write a failing test first when fixing a bug — it proves the bug and
   guards the fix.
3. Keep the public API backward compatible within a major version. New
   options should default to current behavior.
4. Run the full suite (`npm test`) and the examples
   (`npm run example`, `npm run example:cjs`, `npm run example:round`).
5. Add a `CHANGELOG.md` entry under "Unreleased".
6. Open a pull request describing the change and the reasoning. Small,
   focused PRs get reviewed fastest.

## Style

- Match the existing code: `'use strict'`, semicolons, single quotes,
  two-space indent, JSDoc on public functions.
- Prefer clear names over cleverness; this library is meant to be read.
- Error policy: programmer errors (malformed letter, bad option types)
  throw `TypeError`/`RangeError`; player input (empty, non-string,
  wrong-letter answers) never throws — it returns `false` or a result
  with a `reason`.

## Reporting bugs

Include the smallest reproduction you can: the function, its arguments,
what you got, and what you expected. Word-game edge cases (weird
punctuation, accents, articles) are especially welcome.
