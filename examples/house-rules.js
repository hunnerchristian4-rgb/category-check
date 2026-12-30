// Run from the repository root: node examples/house-rules.js
import { createChecker } from 'category-check';

const checker = createChecker({
  wordlist: { food: ['banana', 'banana bread', 'bagel', 'blueberry buckle'] },
});
const round = checker.scoreRound([
  { player: 'Jo', answer: 'Banana Bread' },
  { player: 'Kim', answer: 'banana bread' },
  { player: 'Lee', answer: 'Bagel' },
  { player: 'Sam', answer: 'Apple' },
  { player: 'Pat', answer: 'Blueberry Buckle' },
], { category: 'food', letter: 'b' });

// House rules: shared answers cancel. Only unique answers can earn a bonus.
const counts = new Map(round.groups.map((group) => [group.key, group.count]));
const scores = round.results.map(({ entry, valid, groupKey, score }) => {
  const unique = valid && counts.get(groupKey) === 1;
  const words = unique ? groupKey.split(' ') : [];
  const bonus = words.length > 1 && words.every((word) => word.startsWith(round.letter)) ? 2 : 0;
  return { player: entry.player, points: unique ? score + bonus : 0, bonus };
});

console.log(JSON.stringify(scores, null, 2));
