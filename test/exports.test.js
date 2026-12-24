import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as esm from '../src/index.js';

const require = createRequire(import.meta.url);
const cjs = require('../src/index.cjs');

const EXPECTED_EXPORTS = [
  'VERSION',
  'DEFAULT_SCORE_TABLE',
  'normalizeAnswer',
  'isValidForLetter',
  'editDistance',
  'isTypoMatch',
  'matchesWithTypoTolerance',
  'splitScore',
  'groupAnswers',
  'createChecker',
];

describe('module exports', () => {
  test('ESM entry exposes every named export', () => {
    for (const name of EXPECTED_EXPORTS) {
      assert.ok(name in esm, `missing ESM export: ${name}`);
    }
  });

  test('CJS entry exposes every export', () => {
    for (const name of EXPECTED_EXPORTS) {
      assert.ok(name in cjs, `missing CJS export: ${name}`);
    }
  });

  test('ESM and CJS share one implementation', () => {
    for (const name of EXPECTED_EXPORTS) {
      assert.equal(esm[name], cjs[name], `export differs between entries: ${name}`);
    }
    assert.equal(esm.default, cjs);
  });

  test('package self-reference resolves through the exports map', async () => {
    const viaImport = await import('category-check');
    assert.equal(viaImport.normalizeAnswer, esm.normalizeAnswer);
    const viaRequire = require('category-check');
    assert.equal(viaRequire.normalizeAnswer, cjs.normalizeAnswer);
  });

  test('VERSION matches package.json', () => {
    const pkg = require('../package.json');
    assert.equal(esm.VERSION, pkg.version);
    assert.equal(pkg.license, 'MIT');
    assert.equal(pkg.dependencies, undefined, 'package must stay zero-dependency');
  });

  test('the library works end to end through CJS', () => {
    const checker = cjs.createChecker({ letter: 'b', wordlist: ['banana', 'bagel'] });
    assert.equal(checker.isValid('bananna'), true);
    assert.equal(cjs.splitScore(2), 5);
  });
});
