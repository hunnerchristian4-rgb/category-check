import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidForLetter,
  editDistance,
  isTypoMatch,
  matchesWithTypoTolerance,
} from '../src/index.js';

describe('isValidForLetter', () => {
  test('accepts answers starting with the letter, any case', () => {
    assert.equal(isValidForLetter('banana', 'b'), true);
    assert.equal(isValidForLetter('Banana', 'B'), true);
    assert.equal(isValidForLetter('BANANA', 'b'), true);
  });

  test('rejects answers starting with another letter', () => {
    assert.equal(isValidForLetter('apple', 'b'), false);
    assert.equal(isValidForLetter('banana', 'a'), false);
  });

  test('a leading "the" does not count as the starting letter', () => {
    assert.equal(isValidForLetter('The Beatles', 'b'), true);
    assert.equal(isValidForLetter('The Beatles', 't'), false);
  });

  test('accents fold before the letter check', () => {
    assert.equal(isValidForLetter('éclair', 'e'), true);
    assert.equal(isValidForLetter('Émile', 'e'), true);
    assert.equal(isValidForLetter('Æsop', 'a'), true);
  });

  test('leading punctuation and whitespace are ignored', () => {
    assert.equal(isValidForLetter('  "banana"', 'b'), true);
    assert.equal(isValidForLetter('...banana', 'b'), true);
  });

  test('empty and non-string answers are invalid, not errors', () => {
    assert.equal(isValidForLetter('', 'b'), false);
    assert.equal(isValidForLetter('   ', 'b'), false);
    assert.equal(isValidForLetter('the', 't'), false);
    assert.equal(isValidForLetter(null, 'b'), false);
    assert.equal(isValidForLetter(undefined, 'b'), false);
    assert.equal(isValidForLetter(42, 'b'), false);
    assert.equal(isValidForLetter({}, 'b'), false);
  });

  test('answers starting with a digit never match a letter', () => {
    assert.equal(isValidForLetter('54 studio', 's'), false);
  });

  test('a malformed letter throws', () => {
    assert.throws(() => isValidForLetter('banana', ''), RangeError);
    assert.throws(() => isValidForLetter('banana', 'bb'), RangeError);
    assert.throws(() => isValidForLetter('banana', '7'), RangeError);
    assert.throws(() => isValidForLetter('banana', null), TypeError);
    assert.throws(() => isValidForLetter('banana', 2), TypeError);
  });

  test('an accented letter argument folds to its base', () => {
    assert.equal(isValidForLetter('eclair', 'É'), true);
  });

  test('stripArticles can be turned off', () => {
    assert.equal(isValidForLetter('The Beatles', 't', { stripArticles: false }), true);
    assert.equal(isValidForLetter('The Beatles', 'b', { stripArticles: false }), false);
  });
});

describe('editDistance', () => {
  test('identical strings are distance 0', () => {
    assert.equal(editDistance('banana', 'banana'), 0);
    assert.equal(editDistance('', ''), 0);
  });

  test('classic examples', () => {
    assert.equal(editDistance('kitten', 'sitting'), 3);
    assert.equal(editDistance('flaw', 'lawn'), 2);
    assert.equal(editDistance('banana', 'bananna'), 1); // insertion
    assert.equal(editDistance('banana', 'banan'), 1); // deletion
    assert.equal(editDistance('banana', 'bonana'), 1); // substitution
    assert.equal(editDistance('cat', 'dog'), 3);
  });

  test('empty string distance is the other length', () => {
    assert.equal(editDistance('', 'banana'), 6);
    assert.equal(editDistance('banana', ''), 6);
  });

  test('is symmetric', () => {
    assert.equal(editDistance('kitten', 'sitting'), editDistance('sitting', 'kitten'));
  });

  test('an adjacent transposition costs 2 (plain Levenshtein)', () => {
    assert.equal(editDistance('banana', 'bnaana'), 2);
  });

  test('normalizes by default', () => {
    assert.equal(editDistance('Café', 'cafe'), 0);
    assert.equal(editDistance('The Beatles', 'beatles'), 0);
    assert.equal(editDistance('BANANA', 'banana'), 0);
  });

  test('normalize: false compares raw strings', () => {
    assert.equal(editDistance('Banana', 'banana', { normalize: false }), 1);
    assert.equal(editDistance('café', 'cafe', { normalize: false }), 1);
  });

  test('maxDistance bails out with maxDistance + 1', () => {
    assert.equal(editDistance('kitten', 'sitting', { maxDistance: 1 }), 2);
    assert.equal(editDistance('banana', 'bananna', { maxDistance: 1 }), 1);
    assert.equal(editDistance('banana', 'banana', { maxDistance: 0 }), 0);
    assert.equal(editDistance('a', 'banana', { maxDistance: 2 }), 3);
  });

  test('throws on non-strings and bad maxDistance', () => {
    assert.throws(() => editDistance('a', null), TypeError);
    assert.throws(() => editDistance(1, 'a'), TypeError);
    assert.throws(() => editDistance('a', 'b', { maxDistance: -1 }), RangeError);
    assert.throws(() => editDistance('a', 'b', { maxDistance: 1.5 }), RangeError);
  });
});

describe('isTypoMatch', () => {
  test('exact matches count at any length, after normalization', () => {
    assert.equal(isTypoMatch('cat', 'cat'), true);
    assert.equal(isTypoMatch('Cat', 'CAT'), true);
    assert.equal(isTypoMatch('café', 'cafe'), true);
    assert.equal(isTypoMatch('The Beatles', 'beatles'), true);
  });

  test('spaces are ignored', () => {
    assert.equal(isTypoMatch('icecream', 'ice cream'), true);
    assert.equal(isTypoMatch('ice cream', 'icecream'), true);
  });

  test('one typo is forgiven in 6+ letter words', () => {
    assert.equal(isTypoMatch('bananna', 'banana'), true); // extra letter
    assert.equal(isTypoMatch('banan', 'banana'), true); // missing letter, 5 vs 6
    assert.equal(isTypoMatch('bonana', 'banana'), true); // substituted letter
    assert.equal(isTypoMatch('girafe', 'giraffe'), true);
    assert.equal(isTypoMatch('elephent', 'elephant'), true);
  });

  test('exactly 6 letters is long enough; 5 is not', () => {
    assert.equal(isTypoMatch('bananas', 'banana'), true); // expected length 6
    assert.equal(isTypoMatch('apples', 'apple'), false); // expected length 5
    assert.equal(isTypoMatch('grapes', 'grape'), false);
  });

  test('short words get no typo slack', () => {
    assert.equal(isTypoMatch('bat', 'cat'), false);
    assert.equal(isTypoMatch('cats', 'cat'), false);
    assert.equal(isTypoMatch('dog', 'dogs'), false);
  });

  test('two typos are not forgiven, even in long words', () => {
    assert.equal(isTypoMatch('bonanna', 'banana'), false);
    assert.equal(isTypoMatch('elephontt', 'elephant'), false);
    assert.equal(isTypoMatch('bnaana', 'banana'), false); // transposition = distance 2
  });

  test('a typo may not change the first letter', () => {
    assert.equal(isTypoMatch('canana', 'banana'), false);
    assert.equal(isTypoMatch('xanana', 'banana'), false);
  });

  test('requireSameFirstLetter can be turned off', () => {
    assert.equal(
      isTypoMatch('canana', 'banana', { requireSameFirstLetter: false }),
      true,
    );
  });

  test('minLength and maxDistance are configurable', () => {
    assert.equal(isTypoMatch('apples', 'apple', { minLength: 5 }), true);
    assert.equal(isTypoMatch('bonanna', 'banana', { maxDistance: 2 }), true);
    assert.equal(isTypoMatch('bananna', 'banana', { maxDistance: 0 }), false);
    assert.equal(isTypoMatch('banana', 'banana', { maxDistance: 0 }), true);
  });

  test('empty and non-string inputs never match', () => {
    assert.equal(isTypoMatch('', ''), false);
    assert.equal(isTypoMatch('', 'banana'), false);
    assert.equal(isTypoMatch('banana', ''), false);
    assert.equal(isTypoMatch(null, 'banana'), false);
    assert.equal(isTypoMatch('banana', undefined), false);
  });

  test('bad options throw', () => {
    assert.throws(() => isTypoMatch('a', 'b', { minLength: 0 }), RangeError);
    assert.throws(() => isTypoMatch('a', 'b', { maxDistance: -1 }), RangeError);
  });

  test('matchesWithTypoTolerance is the same function', () => {
    assert.equal(matchesWithTypoTolerance, isTypoMatch);
  });
});
