// ESM entry point. The implementation lives in index.cjs so both module
// systems share exactly one copy of the logic; this file only re-exports it.
import pkg from './index.cjs';

export const VERSION = pkg.VERSION;
export const DEFAULT_SCORE_TABLE = pkg.DEFAULT_SCORE_TABLE;
export const normalizeAnswer = pkg.normalizeAnswer;
export const isValidForLetter = pkg.isValidForLetter;
export const editDistance = pkg.editDistance;
export const isTypoMatch = pkg.isTypoMatch;
export const matchesWithTypoTolerance = pkg.matchesWithTypoTolerance;
export const splitScore = pkg.splitScore;
export const groupAnswers = pkg.groupAnswers;
export const createChecker = pkg.createChecker;

export default pkg;
