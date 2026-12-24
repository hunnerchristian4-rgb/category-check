// CommonJS usage. Run with: node examples/commonjs.cjs
// In a published install this would be: require('category-check')
const { createChecker } = require('../src/index.cjs');

const checker = createChecker({
  letter: 'b',
  wordlist: {
    animal: ['bear', 'beaver', 'banana slug'],
    food: ['banana', 'bagel', 'brownie'],
  },
});

console.log(checker.check('Bananna', { category: 'food' }));
// {
//   valid: true,
//   answer: 'Bananna',
//   normalized: 'bananna',
//   letter: 'b',
//   category: 'food',
//   matched: 'banana',
//   matchType: 'typo',
//   reason: 'ok'
// }

console.log(checker.isValid('bear', { category: 'animal' })); // true
console.log(checker.isValid('bear', { category: 'food' })); // false
console.log(checker.check('apple', { category: 'food' }).reason); // "wrong-letter"
console.log(checker.check('broccoli', { category: 'food' }).reason); // "not-in-wordlist"
