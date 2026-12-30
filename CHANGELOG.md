# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Multiplayer round recipe for Node and the browser, with duplicate cancellation and an alliteration bonus.

## [0.1.0] - 2026-12-24

### Added

- `normalizeAnswer` — lowercase, accent stripping/transliteration,
  leading-"the" removal, and punctuation handling.
- `isValidForLetter` — letter check on the normalized form.
- `editDistance` — Levenshtein distance with optional early exit.
- `isTypoMatch` (alias `matchesWithTypoTolerance`) — one-typo tolerance
  for answers of 6+ letters, with first-letter protection.
- `splitScore` — 10 / 5 / 2 / 1 points for unique / 2-way / 3-way / 4+
  matching answers.
- `groupAnswers` — group matching answers (typo variants included) with
  per-group split scores.
- `createChecker` — wordlist/category-bound checker with `check`,
  `isValid`, `has`, `scoreRound`, and add/remove/words/categories.
- ESM and CommonJS entry points sharing one implementation, plus
  TypeScript type definitions. Zero dependencies.
