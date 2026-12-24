/**
 * Type definitions for category-check.
 * Zero-dependency answer validation for letter/category word games.
 */

export declare const VERSION: string;

/** Points by number of players sharing an answer. 4+ fall back to 1. */
export declare const DEFAULT_SCORE_TABLE: Readonly<Record<number, number>>;

export interface NormalizeOptions {
  /** Drop a leading article. Default: true. */
  stripArticles?: boolean;
  /** Articles to drop when `stripArticles` is on. Default: ['the']. */
  articles?: string[];
}

export interface TypoOptions extends NormalizeOptions {
  /** Minimum expected-answer length for typo slack. Default: 6. */
  minLength?: number;
  /** Maximum edit distance that still counts as a typo. Default: 1. */
  maxDistance?: number;
  /** A typo may not change the first letter. Default: true. */
  requireSameFirstLetter?: boolean;
}

export interface EditDistanceOptions extends NormalizeOptions {
  /** Normalize both strings before comparing. Default: true. */
  normalize?: boolean;
  /** Bail out early, returning `maxDistance + 1` once exceeded. */
  maxDistance?: number;
}

export interface SplitScoreOptions {
  /** Score table merged over the defaults, keyed by player count. */
  table?: Record<number, number>;
  /** Score for counts not in the table (4+ by default). Default: 1. */
  fallbackScore?: number;
}

export type AnswerEntry = string | { answer: string; [key: string]: unknown };

export interface AnswerGroup {
  /** Canonical normalized answer (first seen in the group). */
  key: string;
  /** Same as `key`. */
  normalized: string;
  /** Original answer strings, in submission order. */
  answers: string[];
  /** Original entries as passed in. */
  entries: AnswerEntry[];
  count: number;
  /** `splitScore(count)`. */
  score: number;
}

export interface GroupAnswersOptions extends TypoOptions, SplitScoreOptions {
  /** Skip answers that don't start with this letter. */
  letter?: string;
  /** Merge 6+ letter answers within one typo of a group's key. Default: true. */
  typoTolerance?: boolean;
  /** Sort groups descending by count or score. Default: first-appearance order. */
  sortBy?: 'count' | 'score' | null;
}

export type CheckReason =
  | 'ok'
  | 'invalid-answer'
  | 'empty-answer'
  | 'wrong-letter'
  | 'not-in-wordlist'
  | 'unknown-category';

export interface CheckResult {
  valid: boolean;
  answer: unknown;
  normalized: string;
  letter: string | null;
  category: string | null;
  /** Wordlist entry as originally supplied, or null. */
  matched: string | null;
  matchType: 'exact' | 'typo' | null;
  reason: CheckReason;
}

export interface CheckOptions {
  letter?: string;
  category?: string;
}

export interface RoundResult extends CheckResult {
  entry: AnswerEntry;
  groupKey: string | null;
  score: number;
}

export interface RoundScore {
  letter: string | null;
  category: string | null;
  results: RoundResult[];
  groups: AnswerGroup[];
}

export type Wordlist =
  | string[]
  | Set<string>
  | Record<string, string[] | Set<string>>;

export interface CheckerOptions extends TypoOptions {
  wordlist?: Wordlist;
  /** Additional category lists, merged with `wordlist`. */
  categories?: Record<string, string[] | Set<string>>;
  /** Default letter for checks. */
  letter?: string;
  /** Allow one-typo matches against the wordlist. Default: true. */
  typoTolerance?: boolean;
}

export interface Checker {
  /** Total wordlist entries across all categories. */
  readonly size: number;
  /** Default letter, or null. */
  readonly letter: string | null;
  normalize(answer: string): string;
  isValidForLetter(answer: unknown, letter?: string): boolean;
  check(answer: unknown, options?: CheckOptions | string): CheckResult;
  isValid(answer: unknown, options?: CheckOptions | string): boolean;
  has(answer: unknown, category?: string): boolean;
  add(words: string | Iterable<string>, category?: string): Checker;
  remove(word: string, category?: string): boolean;
  words(category?: string): string[];
  categories(): string[];
  groupAnswers(entries: AnswerEntry[], options?: GroupAnswersOptions): AnswerGroup[];
  scoreRound(entries: AnswerEntry[], options?: CheckOptions | string): RoundScore;
}

export declare function normalizeAnswer(input: string, options?: NormalizeOptions): string;

export declare function isValidForLetter(
  answer: unknown,
  letter: string,
  options?: NormalizeOptions,
): boolean;

export declare function editDistance(
  a: string,
  b: string,
  options?: EditDistanceOptions,
): number;

export declare function isTypoMatch(
  answer: unknown,
  expected: unknown,
  options?: TypoOptions,
): boolean;

/** Alias of {@link isTypoMatch}. */
export declare const matchesWithTypoTolerance: typeof isTypoMatch;

export declare function splitScore(
  count: number | unknown[] | { count: number },
  options?: SplitScoreOptions,
): number;

export declare function groupAnswers(
  entries: AnswerEntry[],
  options?: GroupAnswersOptions,
): AnswerGroup[];

export declare function createChecker(options?: CheckerOptions | string[] | Set<string>): Checker;

declare const categoryCheck: {
  VERSION: typeof VERSION;
  DEFAULT_SCORE_TABLE: typeof DEFAULT_SCORE_TABLE;
  normalizeAnswer: typeof normalizeAnswer;
  isValidForLetter: typeof isValidForLetter;
  editDistance: typeof editDistance;
  isTypoMatch: typeof isTypoMatch;
  matchesWithTypoTolerance: typeof matchesWithTypoTolerance;
  splitScore: typeof splitScore;
  groupAnswers: typeof groupAnswers;
  createChecker: typeof createChecker;
};

export default categoryCheck;
