# category-check

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org)
[![Tests](https://github.com/hunnerchristian4-rgb/category-check/actions/workflows/ci.yml/badge.svg)](https://github.com/hunnerchristian4-rgb/category-check/actions/workflows/ci.yml)
[![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)
[![ESM + CommonJS](https://img.shields.io/badge/module-ESM%20%2B%20CJS-informational.svg)](#install)
[![TypeScript types included](https://img.shields.io/badge/types-included-blue.svg)](src/index.d.ts)

**Zero-dependency answer validation and split scoring for "one letter, every category" word games.**

```js
import { normalizeAnswer, isTypoMatch, splitScore } from 'category-check';

normalizeAnswer('  The Café  ');   // 'cafe'
isTypoMatch('bananna', 'banana');  // true  — one typo forgiven in 6+ letter words
isTypoMatch('apples', 'apple');    // false — never in short words
splitScore(1); // 10 (unique)   splitScore(2); // 5   splitScore(3); // 2
// groupAnswers: banana → 2 players, 5 points each · bagel → 1 player, 10 points
```

## Install

```sh
npm install category-check   # once published to npm — not live yet
git clone https://github.com/hunnerchristian4-rgb/category-check && cd category-check && npm test   # works today
```

Runnable samples: [`examples/basic.js`](examples/basic.js) · [`examples/score-a-round.js`](examples/score-a-round.js) · [`examples/commonjs.cjs`](examples/commonjs.cjs)

It handles the fiddly parts that every such game re-implements badly:

- **Normalization** — case, accents, punctuation, and a leading "the"
  never cause a false rejection (`The Café!` and `cafe` are the same answer).
- **Letter checks** — does this answer actually start with the round's letter?
- **Typo tolerance** — one typo is forgiven in words of 6+ letters
  (`bananna` counts as `banana`), never in short words (`apples` ≠ `apple`),
  and never when it changes the first letter.
- **Split scoring** — a unique answer scores 10; if two players match they
  get 5 each, three get 2 each, four or more get 1 each.
- **Wordlist checking** — bind category wordlists to a checker and validate
  or score a whole round in one call, with a machine-readable reason for
  every rejection.

Pure JavaScript, no dependencies, works in Node ≥ 18 and in browsers via
any bundler. ESM and CommonJS entry points share a single implementation,
and TypeScript types are included.

## Import (ESM + CommonJS)

```js
// ESM
import { createChecker, groupAnswers, splitScore } from 'category-check';
```

```js
// CommonJS
const { createChecker, groupAnswers, splitScore } = require('category-check');
```

## Quick start

Score a round against category wordlists:

```js
import { createChecker } from 'category-check';

const checker = createChecker({
  letter: 'b',
  wordlist: {
    food: ['banana', 'bagel', 'berry', 'brownie'],
    animal: ['bear', 'beaver', 'bison'],
  },
});

checker.check('Bananna', { category: 'food' });
// {
//   valid: true,
//   answer: 'Bananna',
//   normalized: 'bananna',
//   letter: 'b',
//   category: 'food',
//   matched: 'banana',      // the wordlist entry it matched
//   matchType: 'typo',      // 'exact' | 'typo' | null
//   reason: 'ok',           // see "Rejection reasons" below
// }

const { results } = checker.scoreRound(
  [
    { player: 'sam', answer: 'banana' },
    { player: 'jo', answer: 'Bananna' }, // typo — counts, splits with sam
    { player: 'kim', answer: 'bagel' },
    { player: 'lee', answer: 'apple' }, // wrong letter
  ],
  { category: 'food' },
);

results.map((r) => [r.entry.player, r.score]);
// [['sam', 5], ['jo', 5], ['kim', 10], ['lee', 0]]
```

No wordlist? Open-ended categories work too — group the answers and let
matching ones split:

```js
import { groupAnswers } from 'category-check';

const groups = groupAnswers(['banana', 'Bananna', 'bagel', 'apple'], {
  letter: 'b', // 'apple' is filtered out
});
// [
//   { key: 'banana', answers: ['banana', 'Bananna'], count: 2, score: 5, ... },
//   { key: 'bagel',  answers: ['bagel'],             count: 1, score: 10, ... },
// ]
```

Runnable versions of these live in [`examples/`](examples/).

## How answers are compared

### Normalization

Every comparison happens on the normalized form:

| Input | Normalized | Why |
| --- | --- | --- |
| `The Beatles` | `beatles` | leading "the" dropped |
| `Café` | `cafe` | lowercased, accents stripped |
| `Æsop` | `aesop` | transliterated |
| `don't` | `dont` | apostrophes join |
| `well-known` | `well known` | hyphens become spaces |
| `St. Louis` | `st louis` | punctuation becomes spaces |
| `rock & roll` | `rock and roll` | `&` becomes "and" |
| `  ice   cream ` | `ice cream` | whitespace collapsed |
| `Studio 54` | `studio 54` | digits kept |

Only `the` is dropped by default. Pass
`{ articles: ['the', 'a', 'an'] }` to drop more, or
`{ stripArticles: false }` to keep articles.

### Typo tolerance

An answer matches an expected answer when, after normalization (spaces
ignored, so `icecream` matches `ice cream`):

1. they are identical — always a match, at any length; or
2. the expected answer is **at least 6 letters** long and the edit
   distance is **1** — one insertion, deletion, or substitution; and
3. the **first letter still agrees**, so a typo can't smuggle an answer
   past the letter check (`canana` does not match `banana`).

Short words get no slack: `apples` doesn't match `apple`, `bat` doesn't
match `cat`. Two typos never match, even in long words — and note that an
adjacent transposition (`bnaana`) is edit distance 2, so it doesn't match
either. Tune with `{ minLength, maxDistance, requireSameFirstLetter }`.

### Split scoring

| Players with the same answer | Points each |
| --- | --- |
| 1 (unique) | 10 |
| 2 | 5 |
| 3 | 2 |
| 4 or more | 1 |

Typo variants of the same answer count as the same answer for splitting,
so `banana` + `bananna` is a 2-way split (5 each), not two uniques.

## API

### `normalizeAnswer(input, options?)`

Returns the normalized form of `input` (see the table above). Throws a
`TypeError` for non-string input.

Options: `stripArticles` (default `true`), `articles` (default `['the']`).

### `isValidForLetter(answer, letter, options?)`

`true` when `answer` is non-empty after normalization and starts with
`letter`. Case, accents, leading punctuation, and a leading "the" are
handled: `isValidForLetter('The Beatles', 'b') === true`. Empty or
non-string answers return `false`; a malformed `letter` (not a single
a–z letter) throws, since that's a programmer error. Accepts the
normalization options.

### `editDistance(a, b, options?)`

Levenshtein distance between two strings. Both are normalized first
unless `{ normalize: false }`. With `{ maxDistance: n }` it bails out
early and returns `n + 1` once the distance is known to exceed `n` —
useful when scanning a large wordlist for near matches.

### `isTypoMatch(answer, expected, options?)`

The typo-tolerance check described above. Also exported under the alias
`matchesWithTypoTolerance`. Options: `minLength` (default `6`),
`maxDistance` (default `1`), `requireSameFirstLetter` (default `true`),
plus the normalization options.

### `splitScore(count, options?)`

Points for an answer shared by `count` players: 10 / 5 / 2 / 1.
`count` may be a number, an array (length used), or a group object with
a `count` property. Override with `{ table: { 1: 100 } }` (merged over
the defaults) and `{ fallbackScore: 0 }` for counts not in the table.
Throws a `RangeError` for counts below 1.

### `groupAnswers(entries, options?)`

Groups answers that count as the same answer. Entries are strings or
objects with an `answer` property (e.g. `{ player, answer }`); originals
are preserved. Returns groups in first-appearance order:

```js
{
  key,        // canonical normalized answer (first seen in the group)
  normalized, // same as key
  answers,    // original answer strings
  entries,    // original entries as passed in
  count,      // entries in the group
  score,      // splitScore(count)
}
```

Options:

- `letter` — skip answers that don't start with this letter.
- `typoTolerance` (default `true`) — a 6+ letter answer within one typo
  of a group's canonical answer joins that group. Comparison is only
  against the canonical answer, never chained through other members, so
  groups can't drift.
- `sortBy` — `'count'` or `'score'` to sort descending.
- Plus the typo, normalization, and split-score options.

Empty answers and entries without a string `answer` are skipped. Every
entry counts once — if a player can submit twice, dedupe per player
before grouping.

### `createChecker(options?)`

Creates a checker bound to a wordlist, a letter, or both.
`createChecker(['banana', 'bagel'])` is shorthand for a single wordlist.

Options:

- `wordlist` — an array/Set of words (one list, category name
  `'default'`), an object mapping category names to arrays/Sets, or
  omitted for open-ended categories (any non-empty answer starting with
  the letter is valid).
- `categories` — additional category lists, merged with `wordlist`.
- `letter` — default letter for checks.
- `typoTolerance` (default `true`), plus the typo and normalization
  options (`minLength`, `maxDistance`, `stripArticles`, `articles`).

Exact wordlist lookups are O(1) via a normalized index. Typo matching
scans the relevant category linearly with an early-exit edit distance,
which is fine for game-sized lists (thousands of entries).

#### Checker methods

| Method | Description |
| --- | --- |
| `check(answer, { letter, category }?)` | Full result object (below). A single-letter string is shorthand for `{ letter }`. Without a category, every list is searched. |
| `isValid(answer, options?)` | Boolean shorthand for `check(...).valid`. |
| `has(answer, category?)` | In the wordlist (exact or typo-tolerant)? Ignores the letter. |
| `scoreRound(entries, { letter, category }?)` | Validate + group + split-score a round. Returns `{ letter, category, results, groups }`; `results` aligns with input order, each with `entry`, `groupKey`, and `score` (0 when invalid). Typo variants group under the wordlist entry they matched. |
| `groupAnswers(entries, options?)` | `groupAnswers` with the checker's letter/typo settings as defaults. |
| `isValidForLetter(answer, letter?)` | Letter check using the checker's letter unless one is given. |
| `normalize(answer)` | Normalize with the checker's options. |
| `add(words, category?)` | Add a word or array/Set of words; creates the category. Chainable. |
| `remove(word, category?)` | Remove by exact normalized form (all lists if no category). Returns whether anything was removed. |
| `words(category?)` | Words as originally supplied; without a category, all words deduplicated. |
| `categories()` | Category names in insertion order. |
| `size` | Total wordlist entries across all categories. |
| `letter` | The checker's default letter, or `null`. |

#### `check()` result and rejection reasons

```js
{
  valid,      // boolean
  answer,     // as passed in
  normalized, // normalized form ('' for non-strings)
  letter,     // letter enforced, or null
  category,   // category searched/matched, or null
  matched,    // wordlist entry as supplied, or null
  matchType,  // 'exact' | 'typo' | null
  reason,     // 'ok' when valid
}
```

`reason` is one of `'ok'`, `'invalid-answer'` (non-string),
`'empty-answer'`, `'wrong-letter'`, `'not-in-wordlist'`, or
`'unknown-category'`. `matched` is reported even for a wrong-letter
answer when it exists in the wordlist, so UIs can explain themselves
("that's a real food, but this round is B").

### Constants

- `DEFAULT_SCORE_TABLE` — the frozen `{ 1: 10, 2: 5, 3: 2 }` table
  (4+ fall back to 1).
- `VERSION` — the package version string.

## Examples

```sh
node examples/basic.js         # normalization, letter/typo checks, grouping
node examples/commonjs.cjs     # createChecker via require()
node examples/score-a-round.js # scoring a full round
```

### Cancel duplicates and reward alliteration

[Run the multiplayer recipe](examples/house-rules.js) with
`node examples/house-rules.js` from this checkout. No install or build is needed.
To use the same file in a browser, save the following as `round.html` at the
repository root, serve that directory over HTTP, and open the page with the
console visible. The import map loads the published module from jsDelivr;
the Node example uses the local package instead.

```html
<!doctype html>
<title>Round scores</title>
<script type="importmap">
  { "imports": { "category-check": "https://cdn.jsdelivr.net/npm/category-check@0.1.0/+esm" } }
</script>
<script type="module" src="./examples/house-rules.js"></script>
```

These are **house rules**, not changes to `scoreRound`. The recipe uses
`groupKey` and the group counts so differently capitalized answers cancel
*before* any bonus. A valid unique answer keeps its score and gets two extra
points if it has at least two words and every word in the normalized group
key starts with the round letter. The bonus is included in `points`.

For B, Jo and Kim both submitted “banana bread”, Lee chose “Bagel”, Sam's
“Apple” has the wrong letter, and Pat's “Blueberry Buckle” earns the bonus.
The recipe prints this array in submission order:

```json
[
  {"player":"Jo","points":0,"bonus":0},
  {"player":"Kim","points":0,"bonus":0},
  {"player":"Lee","points":10,"bonus":0},
  {"player":"Sam","points":0,"bonus":0},
  {"player":"Pat","points":12,"bonus":2}
]
```

Replace `wordlist.food` with your own answers. If you rename the category,
change `category` in the round options to match it.

## Development

```sh
npm test           # node --test, no test framework to install
npm run example    # run the basic example
```

There are no dependencies to install — `npm install` only fetches the
package itself. Contributions welcome; see
[CONTRIBUTING.md](CONTRIBUTING.md).

## Topics

`word-game` `validation` `normalization` `edit-distance` `levenshtein` `typo-tolerance` `scoring` `categories` `scattergories` `zero-dependency` `esm` `commonjs` `typescript`

## License

[MIT](LICENSE) © Hunter Christian Smith
