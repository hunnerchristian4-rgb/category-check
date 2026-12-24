import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAnswer } from '../src/index.js';

describe('normalizeAnswer: case and whitespace', () => {
  test('lowercases', () => {
    assert.equal(normalizeAnswer('BANANA'), 'banana');
    assert.equal(normalizeAnswer('BaNaNa'), 'banana');
  });

  test('trims and collapses whitespace', () => {
    assert.equal(normalizeAnswer('  ice   cream  '), 'ice cream');
    assert.equal(normalizeAnswer('\tnew\n york\r\n'), 'new york');
  });

  test('empty and whitespace-only input normalize to empty string', () => {
    assert.equal(normalizeAnswer(''), '');
    assert.equal(normalizeAnswer('   '), '');
  });
});

describe('normalizeAnswer: accents', () => {
  test('strips diacritics', () => {
    assert.equal(normalizeAnswer('café'), 'cafe');
    assert.equal(normalizeAnswer('naïve'), 'naive');
    assert.equal(normalizeAnswer('jalapeño'), 'jalapeno');
    assert.equal(normalizeAnswer('Zürich'), 'zurich');
    assert.equal(normalizeAnswer('crème brûlée'), 'creme brulee');
    assert.equal(normalizeAnswer('Ångström'), 'angstrom');
  });

  test('transliterates letters NFD cannot decompose', () => {
    assert.equal(normalizeAnswer('Æsop'), 'aesop');
    assert.equal(normalizeAnswer('straße'), 'strasse');
    assert.equal(normalizeAnswer('smørrebrød'), 'smorrebrod');
    assert.equal(normalizeAnswer('Łódź'), 'lodz');
    assert.equal(normalizeAnswer('œuvre'), 'oeuvre');
  });

  test('accented and unaccented spellings agree', () => {
    assert.equal(normalizeAnswer('Café'), normalizeAnswer('CAFE'));
  });
});

describe('normalizeAnswer: leading article', () => {
  test('drops a leading "the"', () => {
    assert.equal(normalizeAnswer('The Beatles'), 'beatles');
    assert.equal(normalizeAnswer('the quick brown fox'), 'quick brown fox');
    assert.equal(normalizeAnswer('THE HAGUE'), 'hague');
  });

  test('"the" alone normalizes to empty', () => {
    assert.equal(normalizeAnswer('the'), '');
    assert.equal(normalizeAnswer('The'), '');
  });

  test('only the leading article is dropped', () => {
    assert.equal(normalizeAnswer('winnie the pooh'), 'winnie the pooh');
    assert.equal(normalizeAnswer('theatre'), 'theatre');
    assert.equal(normalizeAnswer('them'), 'them');
  });

  test('a/an are kept by default, dropped when configured', () => {
    assert.equal(normalizeAnswer('a cat'), 'a cat');
    assert.equal(normalizeAnswer('a cat', { articles: ['the', 'a', 'an'] }), 'cat');
    assert.equal(normalizeAnswer('an apple', { articles: ['the', 'a', 'an'] }), 'apple');
  });

  test('stripArticles: false keeps the article', () => {
    assert.equal(normalizeAnswer('The Beatles', { stripArticles: false }), 'the beatles');
  });

  test('punctuation before the article does not block stripping', () => {
    assert.equal(normalizeAnswer('"The Beatles"'), 'beatles');
    assert.equal(normalizeAnswer('...the beatles'), 'beatles');
  });
});

describe('normalizeAnswer: punctuation', () => {
  test('apostrophes join instead of splitting', () => {
    assert.equal(normalizeAnswer("don't"), 'dont');
    assert.equal(normalizeAnswer('O’Brien'), 'obrien');
    assert.equal(normalizeAnswer("rock 'n' roll"), 'rock n roll');
  });

  test('hyphens and periods become spaces', () => {
    assert.equal(normalizeAnswer('well-known'), 'well known');
    assert.equal(normalizeAnswer('St. Louis'), 'st louis');
    assert.equal(normalizeAnswer('mother-in-law'), 'mother in law');
  });

  test('ampersand becomes "and"', () => {
    assert.equal(normalizeAnswer('rock & roll'), 'rock and roll');
    assert.equal(normalizeAnswer('AT&T'), 'at and t');
  });

  test('other punctuation is removed', () => {
    assert.equal(normalizeAnswer('hello, world!'), 'hello world');
    assert.equal(normalizeAnswer('(banana)'), 'banana');
    assert.equal(normalizeAnswer('what?!'), 'what');
    assert.equal(normalizeAnswer('!!!'), '');
  });

  test('digits are kept', () => {
    assert.equal(normalizeAnswer('Studio 54'), 'studio 54');
    assert.equal(normalizeAnswer('blink-182'), 'blink 182');
  });
});

describe('normalizeAnswer: input validation', () => {
  test('throws TypeError for non-strings', () => {
    for (const bad of [undefined, null, 42, true, {}, [], Symbol('x')]) {
      assert.throws(() => normalizeAnswer(bad), TypeError);
    }
  });

  test('throws TypeError for malformed options', () => {
    assert.throws(() => normalizeAnswer('cat', 'nope'), TypeError);
    assert.throws(() => normalizeAnswer('cat', { articles: 'the' }), TypeError);
    assert.throws(() => normalizeAnswer('cat', { articles: [42] }), TypeError);
  });

  test('is idempotent', () => {
    const once = normalizeAnswer('  The Crème-Brûlée & Co. ');
    assert.equal(normalizeAnswer(once), once);
  });
});
