// Scoring a full round of a letter/category game (ESM).
// Run with: node examples/score-a-round.js
import { createChecker } from '../src/index.js';

// One checker per game; swap the letter each round by passing it to
// scoreRound, or build a fresh checker per round.
const checker = createChecker({
  wordlist: {
    food: ['banana', 'bagel', 'berry', 'brownie', 'burrito'],
    animal: ['bear', 'beaver', 'bison', 'bobcat'],
  },
});

const submissions = [
  { player: 'sam', answer: 'banana' },
  { player: 'jo', answer: 'Bananna' }, // typo — still counts, splits with sam
  { player: 'kim', answer: 'bagel' },
  { player: 'lee', answer: 'apple' }, // wrong letter
  { player: 'max', answer: 'broccoli' }, // right letter, not in the wordlist
];

const { results } = checker.scoreRound(submissions, {
  letter: 'b',
  category: 'food',
});

for (const result of results) {
  const verdict = result.valid
    ? `${result.score} point(s)`
    : `0 points (${result.reason})`;
  console.log(`${result.entry.player}: "${result.answer}" -> ${verdict}`);
}
// sam: "banana" -> 5 point(s)
// jo: "Bananna" -> 5 point(s)
// kim: "bagel" -> 10 point(s)
// lee: "apple" -> 0 points (wrong-letter)
// max: "broccoli" -> 0 points (not-in-wordlist)
