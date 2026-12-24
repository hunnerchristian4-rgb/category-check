// Basic usage (ESM). Run with: node examples/basic.js
import {
  normalizeAnswer,
  isValidForLetter,
  isTypoMatch,
  splitScore,
  groupAnswers,
} from '../src/index.js';

console.log(normalizeAnswer('  The Café  ')); // "cafe"
console.log(normalizeAnswer("Rock & Roll!")); // "rock and roll"

console.log(isValidForLetter('The Beatles', 'b')); // true
console.log(isValidForLetter('apple', 'b')); // false

// One typo is forgiven in words of 6+ letters, never in short words,
// and never if it changes the first letter.
console.log(isTypoMatch('bananna', 'banana')); // true
console.log(isTypoMatch('apples', 'apple')); // false (5 letters)
console.log(isTypoMatch('canana', 'banana')); // false (first letter)

// Matching answers split the points.
console.log(splitScore(1)); // 10 (unique)
console.log(splitScore(2)); // 5
console.log(splitScore(3)); // 2
console.log(splitScore(4)); // 1

const groups = groupAnswers(
  [
    { player: 'sam', answer: 'banana' },
    { player: 'jo', answer: 'Bananna' }, // typo variant, same group
    { player: 'kim', answer: 'bagel' },
    { player: 'lee', answer: 'apple' }, // wrong letter, filtered out
  ],
  { letter: 'b' },
);

for (const group of groups) {
  console.log(
    `${group.key}: ${group.count} player(s), ${group.score} point(s) each`,
  );
}
// banana: 2 player(s), 5 point(s) each
// bagel: 1 player(s), 10 point(s) each
