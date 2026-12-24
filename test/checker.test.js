import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createChecker } from '../src/index.js';

describe('createChecker with a flat wordlist', () => {
  const checker = createChecker({ wordlist: ['banana', 'bagel', 'The Beatles', 'café'] });

  test('exact match after normalization', () => {
    const result = checker.check('BANANA');
    assert.equal(result.valid, true);
    assert.equal(result.reason, 'ok');
    assert.equal(result.matched, 'banana');
    assert.equal(result.matchType, 'exact');
    assert.equal(result.normalized, 'banana');
    assert.equal(result.category, 'default');
  });

  test('matched reports the wordlist entry as supplied', () => {
    assert.equal(checker.check('beatles').matched, 'The Beatles');
    assert.equal(checker.check('cafe').matched, 'café');
  });

  test('one typo in a 6+ letter word still matches', () => {
    const result = checker.check('bananna');
    assert.equal(result.valid, true);
    assert.equal(result.matched, 'banana');
    assert.equal(result.matchType, 'typo');
  });

  test('short words get no typo slack', () => {
    // 'bagel' is 5 letters: 'bagels' must not match.
    const result = checker.check('bagels');
    assert.equal(result.valid, false);
    assert.equal(result.reason, 'not-in-wordlist');
    assert.equal(result.matched, null);
  });

  test('unknown answers are rejected with a reason', () => {
    const result = checker.check('broccoli');
    assert.equal(result.valid, false);
    assert.equal(result.reason, 'not-in-wordlist');
  });

  test('empty and non-string answers get distinct reasons', () => {
    assert.equal(checker.check('').reason, 'empty-answer');
    assert.equal(checker.check('   ').reason, 'empty-answer');
    assert.equal(checker.check(null).reason, 'invalid-answer');
    assert.equal(checker.check(42).reason, 'invalid-answer');
    assert.equal(checker.check(undefined).valid, false);
  });

  test('isValid is the boolean shorthand', () => {
    assert.equal(checker.isValid('banana'), true);
    assert.equal(checker.isValid('broccoli'), false);
  });

  test('has() checks membership, typo-tolerant', () => {
    assert.equal(checker.has('banana'), true);
    assert.equal(checker.has('bananna'), true);
    assert.equal(checker.has('broccoli'), false);
    assert.equal(checker.has(''), false);
    assert.equal(checker.has(null), false);
  });

  test('size, words, categories', () => {
    assert.equal(checker.size, 4);
    assert.deepEqual(checker.categories(), ['default']);
    assert.deepEqual(checker.words(), ['banana', 'bagel', 'The Beatles', 'café']);
    assert.deepEqual(checker.words('nope'), []);
  });

  test('array shorthand and Set wordlists work', () => {
    assert.equal(createChecker(['banana']).isValid('banana'), true);
    assert.equal(createChecker({ wordlist: new Set(['banana']) }).isValid('banana'), true);
    assert.equal(createChecker(new Set(['banana'])).isValid('banana'), true);
  });

  test('duplicate and empty wordlist entries are deduplicated/skipped', () => {
    const c = createChecker({ wordlist: ['banana', 'Banana', '', '  ', null, 42] });
    assert.equal(c.size, 1);
    assert.deepEqual(c.words(), ['banana']);
  });
});

describe('createChecker with categories and a letter', () => {
  const checker = createChecker({
    letter: 'b',
    wordlist: {
      animal: ['bear', 'banana slug', 'beaver'],
      food: ['banana', 'bagel'],
      band: ['The Beatles'],
    },
  });

  test('category restricts the search', () => {
    assert.equal(checker.isValid('banana', { category: 'food' }), true);
    assert.equal(checker.isValid('banana', { category: 'animal' }), false);
    assert.equal(checker.check('banana', { category: 'animal' }).reason, 'not-in-wordlist');
  });

  test('without a category every list is searched and reported', () => {
    const result = checker.check('beaver');
    assert.equal(result.valid, true);
    assert.equal(result.category, 'animal');
  });

  test('unknown category is its own reason', () => {
    const result = checker.check('banana', { category: 'sport' });
    assert.equal(result.valid, false);
    assert.equal(result.reason, 'unknown-category');
  });

  test('the checker letter is enforced', () => {
    const c = createChecker({ letter: 'b', wordlist: ['banana', 'apple'] });
    const result = c.check('apple');
    assert.equal(result.valid, false);
    assert.equal(result.reason, 'wrong-letter');
    // The match is still reported so a UI can explain the rejection.
    assert.equal(result.matched, 'apple');
  });

  test('per-check letter overrides the checker letter', () => {
    assert.equal(checker.isValid('banana', { letter: 'b', category: 'food' }), true);
    assert.equal(checker.isValid('banana', { letter: 'a', category: 'food' }), false);
    assert.equal(checker.isValid('banana', 'b'), true); // string shorthand
    assert.equal(checker.isValid('banana', 'a'), false);
  });

  test('wrong letter beats wordlist membership', () => {
    const result = checker.check('apple', { category: 'food' });
    assert.equal(result.valid, false);
    assert.equal(result.reason, 'wrong-letter');
  });

  test('letter property and bound helpers', () => {
    assert.equal(checker.letter, 'b');
    assert.equal(checker.normalize('The Beatles'), 'beatles');
    assert.equal(checker.isValidForLetter('banana'), true);
    assert.equal(checker.isValidForLetter('apple'), false);
    assert.equal(checker.isValidForLetter('apple', 'a'), true);
  });

  test('categories() lists names in insertion order', () => {
    assert.deepEqual(checker.categories(), ['animal', 'food', 'band']);
    assert.deepEqual(checker.words('food'), ['banana', 'bagel']);
  });

  test('words() without a category dedupes across categories', () => {
    const c = createChecker({ wordlist: { a: ['banana'], b: ['Banana', 'bagel'] } });
    assert.deepEqual(c.words(), ['banana', 'bagel']);
    assert.equal(c.size, 3); // size counts per-category entries
  });
});

describe('createChecker without a wordlist (open categories)', () => {
  test('any non-empty answer with the right letter is valid', () => {
    const checker = createChecker({ letter: 'b' });
    assert.equal(checker.isValid('banana'), true);
    assert.equal(checker.isValid('bqzx'), true);
    assert.equal(checker.isValid('apple'), false);
    assert.equal(checker.isValid(''), false);
    assert.equal(checker.check('banana').matched, null);
    assert.equal(checker.check('banana').matchType, null);
    assert.equal(checker.size, 0);
    assert.deepEqual(checker.categories(), []);
  });

  test('no letter and no wordlist: only emptiness is rejected', () => {
    const checker = createChecker();
    assert.equal(checker.isValid('anything'), true);
    assert.equal(checker.isValid(''), false);
    assert.equal(checker.letter, null);
  });

  test('bound isValidForLetter throws when no letter is known', () => {
    const checker = createChecker();
    assert.throws(() => checker.isValidForLetter('banana'), RangeError);
    assert.equal(checker.isValidForLetter('banana', 'b'), true);
  });

  test('has() is false without a wordlist', () => {
    assert.equal(createChecker({ letter: 'b' }).has('banana'), false);
  });
});

describe('checker mutation: add / remove', () => {
  test('add is chainable and creates categories', () => {
    const checker = createChecker({ wordlist: ['banana'] });
    const returned = checker.add('bagel').add(['berry', 'beet'], 'food');
    assert.equal(returned, checker);
    assert.equal(checker.isValid('bagel'), true);
    assert.equal(checker.isValid('berry', { category: 'food' }), true);
    assert.deepEqual(checker.categories(), ['default', 'food']);
    assert.equal(checker.size, 4);
  });

  test('remove works by normalized form and reports success', () => {
    const checker = createChecker({ wordlist: ['banana', 'bagel'] });
    assert.equal(checker.remove('BANANA'), true);
    assert.equal(checker.isValid('banana'), false);
    assert.equal(checker.remove('banana'), false);
    assert.equal(checker.size, 1);
  });

  test('remove without a category removes from every list', () => {
    const checker = createChecker({ wordlist: { a: ['banana'], b: ['banana'] } });
    assert.equal(checker.remove('banana'), true);
    assert.equal(checker.size, 0);
  });

  test('remove with a category only touches that list', () => {
    const checker = createChecker({ wordlist: { a: ['banana'], b: ['banana'] } });
    assert.equal(checker.remove('banana', 'a'), true);
    assert.equal(checker.isValid('banana', { category: 'b' }), true);
    assert.equal(checker.remove('banana', 'nope'), false);
  });

  test('a typo does not remove a word', () => {
    const checker = createChecker({ wordlist: ['banana'] });
    assert.equal(checker.remove('bananna'), false);
    assert.equal(checker.size, 1);
  });
});

describe('checker options', () => {
  test('typoTolerance: false requires exact wordlist matches', () => {
    const checker = createChecker({ wordlist: ['banana'], typoTolerance: false });
    assert.equal(checker.isValid('banana'), true);
    assert.equal(checker.isValid('bananna'), false);
  });

  test('minLength can lower the typo threshold', () => {
    const checker = createChecker({ wordlist: ['apple'], minLength: 5 });
    assert.equal(checker.isValid('apples'), true);
  });

  test('a malformed letter throws at creation and at check time', () => {
    assert.throws(() => createChecker({ letter: 'bb' }), RangeError);
    const checker = createChecker({ wordlist: ['banana'] });
    assert.throws(() => checker.check('banana', { letter: '7' }), RangeError);
  });

  test('malformed category arguments throw', () => {
    const checker = createChecker({ wordlist: ['banana'] });
    assert.throws(() => checker.check('banana', { category: 42 }), TypeError);
    assert.throws(() => checker.add('bagel', ''), TypeError);
    assert.throws(() => checker.add('bagel', 42), TypeError);
  });

  test('malformed wordlist throws', () => {
    assert.throws(() => createChecker({ wordlist: 'banana' }), TypeError);
    assert.throws(() => createChecker({ wordlist: { food: 'banana' } }), TypeError);
  });

  test('categories option merges with wordlist', () => {
    const checker = createChecker({
      wordlist: ['banana'],
      categories: { animal: ['bear'] },
    });
    assert.deepEqual(checker.categories(), ['default', 'animal']);
    assert.equal(checker.isValid('bear', { category: 'animal' }), true);
  });
});

describe('checker.scoreRound', () => {
  const checker = createChecker({
    letter: 'b',
    wordlist: { food: ['banana', 'bagel', 'berry', 'brownie'] },
  });

  test('validates, groups, and split-scores a round', () => {
    const { results, groups } = checker.scoreRound(
      [
        { player: 'sam', answer: 'banana' },
        { player: 'jo', answer: 'Banana' },
        { player: 'kim', answer: 'bagel' },
        { player: 'lee', answer: 'apple' },
      ],
      { category: 'food' },
    );
    assert.equal(results.length, 4);
    assert.deepEqual(results.map((r) => r.score), [5, 5, 10, 0]);
    assert.deepEqual(results.map((r) => r.valid), [true, true, true, false]);
    assert.equal(results[3].reason, 'wrong-letter');
    assert.equal(results[3].groupKey, null);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].key, 'banana');
    assert.equal(groups[0].count, 2);
  });

  test('typo variants group with the wordlist entry they matched', () => {
    const { results, groups } = checker.scoreRound(['bananna', 'banana', 'brownie'], {
      category: 'food',
    });
    assert.equal(groups.length, 2);
    assert.equal(groups[0].key, 'banana'); // canonical word, not the typo
    assert.deepEqual(results.map((r) => r.score), [5, 5, 10]);
    assert.equal(results[0].matchType, 'typo');
    assert.equal(results[0].groupKey, 'banana');
  });

  test('results align with input order and preserve entries', () => {
    const entries = [{ player: 'sam', answer: 'bagel' }, 'banana', { player: 'kim' }];
    const { results } = checker.scoreRound(entries, { category: 'food' });
    assert.equal(results[0].entry, entries[0]);
    assert.equal(results[1].entry, 'banana');
    assert.equal(results[2].valid, false);
    assert.equal(results[2].score, 0);
  });

  test('three-way and four-way splits score 2 and 1', () => {
    const three = checker.scoreRound(['berry', 'Berry', 'BERRY'], { category: 'food' });
    assert.deepEqual(three.results.map((r) => r.score), [2, 2, 2]);
    const four = checker.scoreRound(['berry', 'Berry', 'BERRY', 'berry!'], {
      category: 'food',
    });
    assert.deepEqual(four.results.map((r) => r.score), [1, 1, 1, 1]);
  });

  test('open-category round: grouping still applies typo tolerance', () => {
    const open = createChecker({ letter: 'b' });
    const { results, groups } = open.scoreRound(['banana', 'bananna', 'bagel', 'apple']);
    assert.deepEqual(results.map((r) => r.score), [5, 5, 10, 0]);
    assert.equal(groups.length, 2);
  });

  test('empty round scores nothing', () => {
    const { results, groups } = checker.scoreRound([], { category: 'food' });
    assert.deepEqual(results, []);
    assert.deepEqual(groups, []);
  });

  test('throws on non-array entries', () => {
    assert.throws(() => checker.scoreRound('banana'), TypeError);
  });

  test('bound groupAnswers uses the checker letter by default', () => {
    const groups = checker.groupAnswers(['banana', 'apple', 'Banana']);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].key, 'banana');
    assert.equal(groups[0].count, 2);
    // ...but an explicit letter overrides it.
    const aGroups = checker.groupAnswers(['apple', 'avocado'], { letter: 'a' });
    assert.equal(aGroups.length, 2);
  });
});
