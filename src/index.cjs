'use strict';

/**
 * category-check — zero-dependency answer validation for letter/category
 * word games (one letter, many categories, matching answers split points).
 *
 * This file is the single implementation. `src/index.js` is a thin ESM
 * wrapper that re-exports everything from here, so the CommonJS and ESM
 * entry points can never drift apart.
 */

const VERSION = '0.1.0';

/** Points by number of players who gave the same answer. 4+ fall back to 1. */
const DEFAULT_SCORE_TABLE = Object.freeze({ 1: 10, 2: 5, 3: 2 });
const DEFAULT_FALLBACK_SCORE = 1;
const DEFAULT_MIN_TYPO_LENGTH = 6;
const DEFAULT_MAX_TYPO_DISTANCE = 1;
const DEFAULT_CATEGORY = 'default';

/**
 * Letters that Unicode NFD decomposition does not break into an ASCII base
 * letter plus a combining mark, mapped to their usual ASCII spelling.
 */
const SPECIAL_LETTERS = {
  æ: 'ae',
  œ: 'oe',
  ß: 'ss',
  ø: 'o',
  đ: 'd',
  ð: 'd',
  ł: 'l',
  þ: 'th',
  ħ: 'h',
  ŋ: 'n',
  ƒ: 'f',
  ı: 'i',
};

function typeName(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function assertOptionsObject(options, fnName) {
  if (options === undefined || options === null) return {};
  if (typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError(`${fnName} options must be an object, got ${typeName(options)}`);
  }
  return options;
}

/**
 * Normalize an answer for comparison.
 *
 * - Lowercases.
 * - Strips accents/diacritics (`café` -> `cafe`, `naïve` -> `naive`) and
 *   transliterates letters like `æ`, `ß`, `ø`.
 * - Drops a leading article (`The Beatles` -> `beatles`). Only `the` by
 *   default; pass `articles: ['the', 'a', 'an']` to drop more, or
 *   `stripArticles: false` to keep them.
 * - Removes punctuation: apostrophes vanish (`don't` -> `dont`), other
 *   punctuation becomes a space (`well-known` -> `well known`,
 *   `St. Louis` -> `st louis`), and `&` becomes `and`.
 * - Collapses runs of whitespace and trims.
 *
 * Digits are kept (`studio 54` stays `studio 54`).
 *
 * @param {string} input
 * @param {{stripArticles?: boolean, articles?: string[]}} [options]
 * @returns {string} the normalized answer (may be empty)
 * @throws {TypeError} if `input` is not a string
 */
function normalizeAnswer(input, options) {
  if (typeof input !== 'string') {
    throw new TypeError(`normalizeAnswer expects a string, got ${typeName(input)}`);
  }
  const opts = assertOptionsObject(options, 'normalizeAnswer');

  let text = input.toLowerCase();
  text = text.replace(/[æœßøđðłþħŋƒı]/g, (ch) => SPECIAL_LETTERS[ch]);
  // Split accented letters into base + combining marks, then drop the marks.
  text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  text = text.replace(/&/g, ' and ');
  // Apostrophes join rather than split: "don't" -> "dont", "o'brien" -> "obrien".
  text = text.replace(/['’‘`´]/g, '');
  // Everything else that is not a letter/digit/space becomes a space.
  text = text.replace(/[^a-z0-9]+/g, ' ');

  const words = text.split(' ').filter(Boolean);

  if (opts.stripArticles !== false && words.length > 0) {
    const articles = opts.articles === undefined ? ['the'] : opts.articles;
    if (!Array.isArray(articles)) {
      throw new TypeError('normalizeAnswer option "articles" must be an array of strings');
    }
    const articleSet = new Set(
      articles.map((a) => {
        if (typeof a !== 'string') {
          throw new TypeError('normalizeAnswer option "articles" must be an array of strings');
        }
        // Normalize the article itself without recursing into article stripping.
        return normalizeAnswer(a, { stripArticles: false });
      }),
    );
    while (words.length > 0 && articleSet.has(words[0])) {
      words.shift();
    }
  }

  return words.join(' ');
}

/**
 * Validate and normalize a single game letter.
 * Accented letters fold to their base (`É` -> `e`).
 *
 * @throws {TypeError|RangeError} if the letter is not exactly one a–z letter
 */
function normalizeLetter(letter) {
  if (typeof letter !== 'string') {
    throw new TypeError(`letter must be a string, got ${typeName(letter)}`);
  }
  const normalized = normalizeAnswer(letter, { stripArticles: false });
  if (!/^[a-z]$/.test(normalized)) {
    throw new RangeError(`letter must be a single a-z letter, got ${JSON.stringify(letter)}`);
  }
  return normalized;
}

/**
 * Is `answer` a non-empty answer that starts with `letter`?
 *
 * Comparison happens after normalization, so case, accents, punctuation,
 * and a leading "the" never cause a false rejection:
 * `isValidForLetter('The Beatles', 'b') === true`.
 *
 * A malformed `letter` is a programmer error and throws; a malformed or
 * empty `answer` simply returns `false`.
 *
 * @param {unknown} answer
 * @param {string} letter single letter, any case
 * @param {{stripArticles?: boolean, articles?: string[]}} [options]
 * @returns {boolean}
 */
function isValidForLetter(answer, letter, options) {
  const target = normalizeLetter(letter);
  if (typeof answer !== 'string') return false;
  const normalized = normalizeAnswer(answer, options);
  return normalized.length > 0 && normalized[0] === target;
}

/**
 * Levenshtein edit distance between two strings: the minimum number of
 * single-character insertions, deletions, or substitutions turning one
 * into the other. (An adjacent transposition therefore costs 2.)
 *
 * By default both strings are normalized first, so
 * `editDistance('Café', 'cafe') === 0`. Pass `{ normalize: false }` for a
 * raw, case-sensitive distance.
 *
 * With `{ maxDistance: n }`, the computation bails out early and returns
 * `n + 1` as soon as the true distance is known to exceed `n` — handy when
 * scanning a large wordlist and you only care about near matches.
 *
 * @param {string} a
 * @param {string} b
 * @param {{normalize?: boolean, maxDistance?: number,
 *          stripArticles?: boolean, articles?: string[]}} [options]
 * @returns {number}
 */
function editDistance(a, b, options) {
  if (typeof a !== 'string' || typeof b !== 'string') {
    throw new TypeError(
      `editDistance expects two strings, got ${typeName(a)} and ${typeName(b)}`,
    );
  }
  const opts = assertOptionsObject(options, 'editDistance');
  let maxDistance = Infinity;
  if (opts.maxDistance !== undefined) {
    if (!Number.isInteger(opts.maxDistance) || opts.maxDistance < 0) {
      throw new RangeError('editDistance option "maxDistance" must be a non-negative integer');
    }
    maxDistance = opts.maxDistance;
  }

  const left = opts.normalize === false ? a : normalizeAnswer(a, opts);
  const right = opts.normalize === false ? b : normalizeAnswer(b, opts);

  if (left === right) return 0;
  if (left.length === 0) return right.length;
  if (right.length === 0) return left.length;
  if (Math.abs(left.length - right.length) > maxDistance) return maxDistance + 1;

  // Two-row dynamic program: O(left * right) time, O(right) memory.
  let previous = new Array(right.length + 1);
  let current = new Array(right.length + 1);
  for (let j = 0; j <= right.length; j += 1) previous[j] = j;

  for (let i = 1; i <= left.length; i += 1) {
    current[0] = i;
    let rowMin = current[0];
    for (let j = 1; j <= right.length; j += 1) {
      const substitution = previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1);
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, substitution);
      if (current[j] < rowMin) rowMin = current[j];
    }
    if (rowMin > maxDistance) return maxDistance + 1;
    [previous, current] = [current, previous];
  }
  return previous[right.length];
}

/** Normalized form with spaces removed, for typo comparison. */
function compact(normalized) {
  return normalized.replace(/ /g, '');
}

function typoSettings(options, fnName) {
  const opts = assertOptionsObject(options, fnName);
  const minLength = opts.minLength === undefined ? DEFAULT_MIN_TYPO_LENGTH : opts.minLength;
  const maxDistance =
    opts.maxDistance === undefined ? DEFAULT_MAX_TYPO_DISTANCE : opts.maxDistance;
  if (!Number.isInteger(minLength) || minLength < 1) {
    throw new RangeError(`${fnName} option "minLength" must be a positive integer`);
  }
  if (!Number.isInteger(maxDistance) || maxDistance < 0) {
    throw new RangeError(`${fnName} option "maxDistance" must be a non-negative integer`);
  }
  return {
    minLength,
    maxDistance,
    requireSameFirstLetter: opts.requireSameFirstLetter !== false,
  };
}

/**
 * Does `answer` match `expected`, allowing for a typo?
 *
 * Rules (all comparisons after normalization, spaces ignored, so
 * `ice cream` matches `icecream`):
 *
 * - An exact match always counts, at any length.
 * - Otherwise the expected answer must be at least 6 letters long
 *   (`minLength`) and within edit distance 1 (`maxDistance`) — one
 *   insertion, deletion, or substitution. Short words get no slack:
 *   `cat` does not match `bat`, and `apple` (5) does not match `apples`.
 * - The first letter must still agree (`requireSameFirstLetter`), so a
 *   typo can never smuggle an answer past the letter check:
 *   `canana` does not match `banana`.
 *
 * @param {unknown} answer
 * @param {unknown} expected
 * @param {{minLength?: number, maxDistance?: number,
 *          requireSameFirstLetter?: boolean,
 *          stripArticles?: boolean, articles?: string[]}} [options]
 * @returns {boolean}
 */
function isTypoMatch(answer, expected, options) {
  const { minLength, maxDistance, requireSameFirstLetter } = typoSettings(
    options,
    'isTypoMatch',
  );
  if (typeof answer !== 'string' || typeof expected !== 'string') return false;

  const a = compact(normalizeAnswer(answer, options));
  const e = compact(normalizeAnswer(expected, options));
  if (a.length === 0 || e.length === 0) return false;
  if (a === e) return true;
  if (e.length < minLength) return false;
  if (requireSameFirstLetter && a[0] !== e[0]) return false;
  return editDistance(a, e, { normalize: false, maxDistance }) <= maxDistance;
}

/**
 * Points for an answer shared by `count` players:
 * unique = 10, 2-way split = 5, 3-way split = 2, 4 or more = 1.
 *
 * `count` may be a number, an array (its length is used), or a group
 * object with a numeric `count` property, as returned by `groupAnswers`.
 *
 * Override the table with `{ table: { 1: 100 } }` (merged over the
 * defaults) and the 4+ value with `{ fallbackScore: 0 }`.
 *
 * @param {number|unknown[]|{count: number}} count
 * @param {{table?: Record<number, number>, fallbackScore?: number}} [options]
 * @returns {number}
 */
function splitScore(count, options) {
  const opts = assertOptionsObject(options, 'splitScore');
  let n = count;
  if (Array.isArray(count)) n = count.length;
  else if (count !== null && typeof count === 'object') n = count.count;

  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1) {
    throw new RangeError(
      `splitScore expects a positive integer count, got ${JSON.stringify(count)}`,
    );
  }

  const table = { ...DEFAULT_SCORE_TABLE, ...(opts.table || {}) };
  const fallback =
    opts.fallbackScore === undefined ? DEFAULT_FALLBACK_SCORE : opts.fallbackScore;
  const score = Object.prototype.hasOwnProperty.call(table, n) ? table[n] : fallback;
  if (typeof score !== 'number' || Number.isNaN(score) || score < 0) {
    throw new RangeError(`splitScore table values must be non-negative numbers, got ${score}`);
  }
  return score;
}

/** Pull the answer string out of a string entry or `{ answer }` object. */
function entryAnswer(entry) {
  if (typeof entry === 'string') return entry;
  if (entry !== null && typeof entry === 'object' && typeof entry.answer === 'string') {
    return entry.answer;
  }
  return null;
}

/**
 * Group answers that count as "the same answer" for scoring.
 *
 * Entries may be plain strings or objects with an `answer` property
 * (e.g. `{ player: 'sam', answer: 'Banana' }`); originals are preserved
 * on each group. Grouping is by normalized form, and — unless
 * `typoTolerance: false` — a 6+ letter answer within one typo of a
 * group's canonical (first-seen) answer joins that group, so `bananna`
 * and `banana` split points instead of each scoring as unique. Typo
 * comparison is only against the canonical answer, never chained through
 * other members, so groups cannot drift.
 *
 * Empty answers and entries without a string answer are skipped. With
 * `{ letter: 'b' }`, answers that don't start with that letter are
 * skipped too.
 *
 * Groups come back in first-appearance order (or `{ sortBy: 'count' }` /
 * `{ sortBy: 'score' }`, descending). Each group is
 * `{ key, normalized, answers, entries, count, score }` where `score`
 * is `splitScore(count)`.
 *
 * Note: every entry counts once. If one player can submit twice, dedupe
 * per player before grouping.
 *
 * @param {Array<string|{answer: string}>} entries
 * @param {{letter?: string, typoTolerance?: boolean,
 *          sortBy?: 'count'|'score'|null,
 *          minLength?: number, maxDistance?: number,
 *          stripArticles?: boolean, articles?: string[]}} [options]
 * @returns {Array<{key: string, normalized: string, answers: string[],
 *          entries: unknown[], count: number, score: number}>}
 */
function groupAnswers(entries, options) {
  if (!Array.isArray(entries)) {
    throw new TypeError(`groupAnswers expects an array, got ${typeName(entries)}`);
  }
  const opts = assertOptionsObject(options, 'groupAnswers');
  const letter = opts.letter === undefined || opts.letter === null
    ? null
    : normalizeLetter(opts.letter);
  const typoTolerance = opts.typoTolerance !== false;

  const groups = [];
  const byKey = new Map();

  for (const entry of entries) {
    const answer = entryAnswer(entry);
    if (answer === null) continue;
    const normalized = normalizeAnswer(answer, opts);
    if (normalized.length === 0) continue;
    if (letter !== null && normalized[0] !== letter) continue;

    let group = byKey.get(normalized);
    if (!group && typoTolerance) {
      group = groups.find((g) => isTypoMatch(normalized, g.key, opts));
    }
    if (!group) {
      group = {
        key: normalized,
        normalized,
        answers: [],
        entries: [],
        count: 0,
        score: 0,
      };
      groups.push(group);
      byKey.set(normalized, group);
    }
    group.answers.push(answer);
    group.entries.push(entry);
  }

  for (const group of groups) {
    group.count = group.entries.length;
    group.score = splitScore(group.count, opts);
  }

  if (opts.sortBy === 'count') groups.sort((a, b) => b.count - a.count);
  else if (opts.sortBy === 'score') groups.sort((a, b) => b.score - a.score);
  else if (opts.sortBy !== undefined && opts.sortBy !== null) {
    throw new RangeError(
      `groupAnswers option "sortBy" must be "count", "score", or null, got ${JSON.stringify(opts.sortBy)}`,
    );
  }

  return groups;
}

/**
 * Create a checker bound to a wordlist, a letter, or both.
 *
 * ```js
 * const checker = createChecker({
 *   letter: 'b',
 *   wordlist: { animal: ['bear', 'banana slug'], food: ['banana', 'bagel'] },
 * });
 * checker.check('Bananna', { category: 'food' });
 * // { valid: true, matched: 'banana', matchType: 'typo', reason: 'ok', ... }
 * ```
 *
 * `wordlist` may be:
 * - an array (or Set) of words — one list, category name `'default'`;
 * - an object mapping category names to arrays/Sets of words;
 * - omitted entirely — then any non-empty answer starting with the
 *   letter is valid (open-ended categories).
 *
 * `createChecker(['bear', 'banana'])` is shorthand for the array form.
 *
 * Options: `letter` (default letter for checks), `typoTolerance`
 * (default true), plus the `isTypoMatch` / `normalizeAnswer` options
 * (`minLength`, `maxDistance`, `stripArticles`, `articles`).
 *
 * Exact wordlist lookups are O(1) via a normalized index. Typo matching
 * scans the relevant category linearly with an early-exit edit distance,
 * which is fine for game-sized lists (thousands of entries).
 */
function createChecker(options) {
  let opts = options;
  if (Array.isArray(options) || options instanceof Set) {
    opts = { wordlist: options };
  }
  opts = assertOptionsObject(opts, 'createChecker');

  const defaultLetter =
    opts.letter === undefined || opts.letter === null ? null : normalizeLetter(opts.letter);
  const typoTolerance = opts.typoTolerance !== false;

  // category name -> Map(normalized word -> original word as supplied)
  const lists = new Map();

  function ensureList(category) {
    if (!lists.has(category)) lists.set(category, new Map());
    return lists.get(category);
  }

  function addWords(words, category, allowSingleString = false) {
    const list = ensureList(category);
    // A bare string is one word for checker.add('bagel'), but a wordlist
    // category given as a string is almost certainly a bug (a forgotten
    // array), so the constructor paths reject it.
    const iterable = allowSingleString && typeof words === 'string' ? [words] : words;
    if (
      typeof iterable === 'string' ||
      !iterable ||
      typeof iterable[Symbol.iterator] !== 'function'
    ) {
      throw new TypeError('wordlist entries must be an array or Set of strings');
    }
    for (const word of iterable) {
      if (typeof word !== 'string') continue;
      const normalized = normalizeAnswer(word, opts);
      if (normalized.length === 0) continue;
      if (!list.has(normalized)) list.set(normalized, word);
    }
  }

  if (opts.wordlist !== undefined && opts.wordlist !== null) {
    if (Array.isArray(opts.wordlist) || opts.wordlist instanceof Set) {
      addWords(opts.wordlist, DEFAULT_CATEGORY);
    } else if (typeof opts.wordlist === 'object') {
      for (const [category, words] of Object.entries(opts.wordlist)) {
        addWords(words, category);
      }
    } else {
      throw new TypeError(
        'createChecker option "wordlist" must be an array, a Set, or an object of category arrays',
      );
    }
  }
  if (opts.categories !== undefined && opts.categories !== null) {
    if (typeof opts.categories !== 'object' || Array.isArray(opts.categories)) {
      throw new TypeError('createChecker option "categories" must be an object of category arrays');
    }
    for (const [category, words] of Object.entries(opts.categories)) {
      addWords(words, category);
    }
  }

  /** Categories to search: the named one, or every list when unnamed. */
  function searchLists(category) {
    if (category !== null) {
      return lists.has(category) ? [[category, lists.get(category)]] : null;
    }
    return [...lists.entries()];
  }

  function findMatch(normalized, category) {
    const targets = searchLists(category);
    if (targets === null) return { unknownCategory: true };
    // Exact match anywhere beats a typo match anywhere.
    for (const [name, list] of targets) {
      if (list.has(normalized)) {
        return { matched: list.get(normalized), matchType: 'exact', category: name };
      }
    }
    if (typoTolerance) {
      for (const [name, list] of targets) {
        for (const [candidate, original] of list) {
          if (isTypoMatch(normalized, candidate, opts)) {
            return { matched: original, matchType: 'typo', category: name };
          }
        }
      }
    }
    return { matched: null, matchType: null, category };
  }

  function resolveCheckOptions(checkOptions) {
    if (typeof checkOptions === 'string') return { letter: checkOptions };
    return assertOptionsObject(checkOptions, 'checker.check');
  }

  /**
   * Check one answer. `checkOptions` is `{ letter, category }`, or a
   * single-letter string as shorthand for `{ letter }`. The letter falls
   * back to the checker's letter; the category falls back to searching
   * every list.
   *
   * Returns `{ valid, answer, normalized, letter, category, matched,
   * matchType, reason }`. `reason` is one of `'ok'`, `'invalid-answer'`,
   * `'empty-answer'`, `'wrong-letter'`, `'not-in-wordlist'`, or
   * `'unknown-category'`. `matched` is the wordlist entry as originally
   * supplied (or null); it is reported even for a wrong-letter answer so
   * UIs can explain themselves.
   */
  function check(answer, checkOptions) {
    const o = resolveCheckOptions(checkOptions);
    const letter =
      o.letter === undefined || o.letter === null
        ? defaultLetter
        : normalizeLetter(o.letter);
    const category = o.category === undefined ? null : o.category;
    if (category !== null && typeof category !== 'string') {
      throw new TypeError('checker.check option "category" must be a string');
    }

    const base = {
      valid: false,
      answer,
      normalized: '',
      letter,
      category,
      matched: null,
      matchType: null,
      reason: 'invalid-answer',
    };
    if (typeof answer !== 'string') return base;

    const normalized = normalizeAnswer(answer, opts);
    base.normalized = normalized;
    if (normalized.length === 0) {
      base.reason = 'empty-answer';
      return base;
    }

    if (lists.size > 0) {
      const found = findMatch(normalized, category);
      if (found.unknownCategory) {
        base.reason = 'unknown-category';
        return base;
      }
      base.matched = found.matched;
      base.matchType = found.matchType;
      base.category = found.category;
    }

    if (letter !== null && normalized[0] !== letter) {
      base.reason = 'wrong-letter';
      return base;
    }
    if (lists.size > 0 && base.matched === null) {
      base.reason = 'not-in-wordlist';
      return base;
    }

    base.valid = true;
    base.reason = 'ok';
    return base;
  }

  /**
   * Score a whole round: validate every entry, group the valid ones
   * (typo variants of the same wordlist entry group together), and
   * assign split scores. Invalid entries score 0.
   *
   * Entries are strings or `{ answer, ... }` objects, preserved on the
   * results. Returns `{ letter, category, results, groups }` where
   * `results` aligns with the input order and each result is the
   * `check()` result plus `{ entry, groupKey, score }`.
   */
  function scoreRound(entries, roundOptions) {
    if (!Array.isArray(entries)) {
      throw new TypeError(`checker.scoreRound expects an array, got ${typeName(entries)}`);
    }
    const o = resolveCheckOptions(roundOptions);
    const letter =
      o.letter === undefined || o.letter === null
        ? defaultLetter
        : normalizeLetter(o.letter);
    const category = o.category === undefined ? null : o.category;

    const results = entries.map((entry) => {
      const answer = entryAnswer(entry);
      const result = check(answer === null ? entry : answer, { letter, category });
      return { ...result, entry, groupKey: null, score: 0 };
    });

    const groups = [];
    const byKey = new Map();
    for (const result of results) {
      if (!result.valid) continue;
      // Group by the wordlist entry when there is one, so "bananna" and
      // "banana" land together even if the typo arrived first.
      const canonical = result.matched
        ? normalizeAnswer(result.matched, opts)
        : result.normalized;
      let group = byKey.get(canonical);
      if (!group && typoTolerance) {
        group = groups.find((g) => isTypoMatch(canonical, g.key, opts));
      }
      if (!group) {
        group = {
          key: canonical,
          normalized: canonical,
          answers: [],
          entries: [],
          count: 0,
          score: 0,
        };
        groups.push(group);
        byKey.set(canonical, group);
      }
      group.answers.push(result.answer);
      group.entries.push(result.entry);
      result.groupKey = group.key;
      result._group = group;
    }

    for (const group of groups) {
      group.count = group.entries.length;
      group.score = splitScore(group.count, opts);
    }
    for (const result of results) {
      if (result._group) {
        result.score = result._group.score;
        delete result._group;
      }
    }

    return { letter, category, results, groups };
  }

  const checker = {
    /** Normalize with this checker's options. */
    normalize(answer) {
      return normalizeAnswer(answer, opts);
    },

    /**
     * Letter check using the checker's default letter unless one is
     * given. Throws if no letter is available from either place.
     */
    isValidForLetter(answer, letter) {
      const target = letter === undefined || letter === null ? defaultLetter : letter;
      if (target === null) {
        throw new RangeError(
          'checker.isValidForLetter needs a letter: pass one or create the checker with { letter }',
        );
      }
      return isValidForLetter(answer, target, opts);
    },

    check,

    /** Boolean shorthand for `check(answer, options).valid`. */
    isValid(answer, checkOptions) {
      return check(answer, checkOptions).valid;
    },

    /**
     * Is this answer in the wordlist (exact, or typo-tolerant when
     * enabled)? Ignores the letter. `category` restricts the search;
     * without one, every list is searched.
     */
    has(answer, category) {
      if (typeof answer !== 'string' || lists.size === 0) return false;
      const normalized = normalizeAnswer(answer, opts);
      if (normalized.length === 0) return false;
      const found = findMatch(normalized, category === undefined ? null : category);
      return !found.unknownCategory && found.matched !== null;
    },

    /** Add a word or array/Set of words. Chainable. Creates the category. */
    add(words, category = DEFAULT_CATEGORY) {
      if (typeof category !== 'string' || category.length === 0) {
        throw new TypeError('checker.add category must be a non-empty string');
      }
      addWords(words, category, true);
      return checker;
    },

    /**
     * Remove a word by exact normalized form (typos don't remove).
     * Without a category, removes from every list. Returns whether
     * anything was removed.
     */
    remove(word, category) {
      if (typeof word !== 'string') return false;
      const normalized = normalizeAnswer(word, opts);
      if (category !== undefined) {
        const list = lists.get(category);
        return list ? list.delete(normalized) : false;
      }
      let removed = false;
      for (const list of lists.values()) {
        if (list.delete(normalized)) removed = true;
      }
      return removed;
    },

    /**
     * Words as originally supplied. With a category, that list only
     * (unknown category -> []). Without one, every word across all
     * categories, deduplicated by normalized form.
     */
    words(category) {
      if (category !== undefined) {
        const list = lists.get(category);
        return list ? [...list.values()] : [];
      }
      const seen = new Set();
      const all = [];
      for (const list of lists.values()) {
        for (const [normalized, original] of list) {
          if (seen.has(normalized)) continue;
          seen.add(normalized);
          all.push(original);
        }
      }
      return all;
    },

    /** Category names, in the order they were first added. */
    categories() {
      return [...lists.keys()];
    },

    /** `groupAnswers` with this checker's letter/typo settings as defaults. */
    groupAnswers(entries, groupOptions) {
      const o = assertOptionsObject(groupOptions, 'checker.groupAnswers');
      return groupAnswers(entries, {
        ...opts,
        letter: defaultLetter === null ? undefined : defaultLetter,
        ...o,
      });
    },

    scoreRound,
  };

  Object.defineProperty(checker, 'size', {
    enumerable: true,
    get() {
      let total = 0;
      for (const list of lists.values()) total += list.size;
      return total;
    },
  });
  Object.defineProperty(checker, 'letter', {
    enumerable: true,
    get() {
      return defaultLetter;
    },
  });

  return checker;
}

module.exports = {
  VERSION,
  DEFAULT_SCORE_TABLE,
  normalizeAnswer,
  isValidForLetter,
  editDistance,
  isTypoMatch,
  matchesWithTypoTolerance: isTypoMatch,
  splitScore,
  groupAnswers,
  createChecker,
};
