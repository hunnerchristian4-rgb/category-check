import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { splitScore, groupAnswers, DEFAULT_SCORE_TABLE } from '../src/index.js';

describe('splitScore', () => {
  test('unique answer scores 10', () => {
    assert.equal(splitScore(1), 10);
  });

  test('2-way split scores 5', () => {
    assert.equal(splitScore(2), 5);
  });

  test('3-way split scores 2', () => {
    assert.equal(splitScore(3), 2);
  });

  test('4 or more score 1', () => {
    assert.equal(splitScore(4), 1);
    assert.equal(splitScore(5), 1);
    assert.equal(splitScore(30), 1);
  });

  test('accepts an array or a group object', () => {
    assert.equal(splitScore(['banana']), 10);
    assert.equal(splitScore(['banana', 'banana']), 5);
    assert.equal(splitScore({ count: 3 }), 2);
  });

  test('custom table merges over the defaults', () => {
    assert.equal(splitScore(1, { table: { 1: 100 } }), 100);
    assert.equal(splitScore(2, { table: { 1: 100 } }), 5);
    assert.equal(splitScore(4, { table: { 4: 3 } }), 3);
  });

  test('custom fallback score', () => {
    assert.equal(splitScore(4, { fallbackScore: 0 }), 0);
    assert.equal(splitScore(9, { fallbackScore: 0 }), 0);
    assert.equal(splitScore(1, { fallbackScore: 0 }), 10);
  });

  test('rejects invalid counts', () => {
    for (const bad of [0, -1, 1.5, NaN, 'two', null, undefined, []]) {
      assert.throws(() => splitScore(bad), RangeError, String(bad));
    }
  });

  test('rejects negative table values', () => {
    assert.throws(() => splitScore(1, { table: { 1: -5 } }), RangeError);
    assert.throws(() => splitScore(4, { fallbackScore: -1 }), RangeError);
  });

  test('DEFAULT_SCORE_TABLE is the documented frozen table', () => {
    assert.deepEqual({ ...DEFAULT_SCORE_TABLE }, { 1: 10, 2: 5, 3: 2 });
    assert.equal(Object.isFrozen(DEFAULT_SCORE_TABLE), true);
  });
});

describe('groupAnswers', () => {
  test('groups identical answers and scores the split', () => {
    const groups = groupAnswers(['banana', 'bagel', 'Banana']);
    assert.equal(groups.length, 2);
    const banana = groups.find((g) => g.key === 'banana');
    const bagel = groups.find((g) => g.key === 'bagel');
    assert.equal(banana.count, 2);
    assert.equal(banana.score, 5);
    assert.deepEqual(banana.answers, ['banana', 'Banana']);
    assert.equal(bagel.count, 1);
    assert.equal(bagel.score, 10);
  });

  test('normalization decides sameness: case, accents, the, punctuation', () => {
    const groups = groupAnswers([
      'The Beatles',
      'beatles!',
      'BEATLES',
      'café',
      'Cafe',
    ]);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].key, 'beatles');
    assert.equal(groups[0].count, 3);
    assert.equal(groups[0].score, 2);
    assert.equal(groups[1].key, 'cafe');
    assert.equal(groups[1].count, 2);
  });

  test('a one-typo variant of a 6+ letter answer joins its group', () => {
    const groups = groupAnswers(['banana', 'bananna', 'bagel']);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].key, 'banana');
    assert.equal(groups[0].count, 2);
    assert.equal(groups[0].score, 5);
  });

  test('typo grouping works when the typo arrives first', () => {
    const groups = groupAnswers(['bananna', 'banana']);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].key, 'bananna'); // first seen is canonical
    assert.equal(groups[0].count, 2);
  });

  test('short answers do not typo-merge', () => {
    const groups = groupAnswers(['apple', 'apples', 'grape', 'grapes']);
    assert.equal(groups.length, 4);
    assert.ok(groups.every((g) => g.score === 10));
  });

  test('typoTolerance: false groups strictly', () => {
    const groups = groupAnswers(['banana', 'bananna'], { typoTolerance: false });
    assert.equal(groups.length, 2);
  });

  test('with typoTolerance off, near-miss spellings stay separate', () => {
    const groups = groupAnswers(['banana', 'bananna', 'bananna'], {
      typoTolerance: false,
    });
    assert.equal(groups.length, 2);
    assert.equal(groups[1].count, 2);
  });

  test('groups do not chain through members', () => {
    // 'bonanna' is 1 typo from member 'bananna' but 2 from canonical
    // 'banana', so it must start its own group.
    const groups = groupAnswers(['banana', 'bananna', 'bonanna']);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].count, 2);
    assert.equal(groups[1].key, 'bonanna');
    assert.equal(groups[1].count, 1);
  });

  test('object entries are preserved', () => {
    const sam = { player: 'sam', answer: 'Banana' };
    const jo = { player: 'jo', answer: 'banana' };
    const groups = groupAnswers([sam, jo, { player: 'kim', answer: 'bagel' }]);
    assert.equal(groups.length, 2);
    assert.deepEqual(groups[0].entries, [sam, jo]);
    assert.deepEqual(groups[0].answers, ['Banana', 'banana']);
  });

  test('empty and malformed entries are skipped', () => {
    const groups = groupAnswers(['', '   ', null, undefined, 42, {}, { answer: 7 }, 'banana']);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].key, 'banana');
  });

  test('letter option filters out wrong-letter answers', () => {
    const groups = groupAnswers(['banana', 'apple', 'The Beatles', 'avocado'], {
      letter: 'b',
    });
    assert.deepEqual(groups.map((g) => g.key), ['banana', 'beatles']);
  });

  test('groups keep first-appearance order by default', () => {
    const groups = groupAnswers(['bagel', 'banana', 'banana', 'banana']);
    assert.deepEqual(groups.map((g) => g.key), ['bagel', 'banana']);
  });

  test('sortBy count / score sorts descending', () => {
    const input = ['bagel', 'banana', 'banana', 'banana', 'berry', 'berry'];
    assert.deepEqual(
      groupAnswers(input, { sortBy: 'count' }).map((g) => g.key),
      ['banana', 'berry', 'bagel'],
    );
    assert.deepEqual(
      groupAnswers(input, { sortBy: 'score' }).map((g) => g.key),
      ['bagel', 'berry', 'banana'],
    );
    assert.throws(() => groupAnswers(input, { sortBy: 'alpha' }), RangeError);
  });

  test('four matching answers score 1 each', () => {
    const groups = groupAnswers(['banana', 'Banana', 'BANANA', 'banana!']);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].count, 4);
    assert.equal(groups[0].score, 1);
  });

  test('empty input gives no groups', () => {
    assert.deepEqual(groupAnswers([]), []);
  });

  test('throws on non-array input and bad letter', () => {
    assert.throws(() => groupAnswers('banana'), TypeError);
    assert.throws(() => groupAnswers(null), TypeError);
    assert.throws(() => groupAnswers(['banana'], { letter: 'bb' }), RangeError);
  });

  test('custom score table flows through', () => {
    const groups = groupAnswers(['banana', 'banana'], { table: { 2: 7 } });
    assert.equal(groups[0].score, 7);
  });
});
