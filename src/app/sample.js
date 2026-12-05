import { newGame, uid } from '../shared/model.js';

const DATA = [
  ['Science', [
    ['This planet is known as the Red Planet', 'Mars'],
    ['H₂O is the chemical formula for this', 'Water'],
    ['The hardest natural substance on Earth', 'Diamond'],
    ['This force keeps your feet on the ground', 'Gravity'],
    ['Often called the powerhouse of the cell', 'Mitochondria'],
  ]],
  ['Geography', [
    ['The largest ocean on Earth', 'The Pacific Ocean'],
    ['This country is home to the Great Pyramids of Giza', 'Egypt'],
    ['The largest river in South America by volume', 'The Amazon'],
    ['Canberra is the capital of this country', 'Australia'],
    ['The smallest country in the world by area', 'Vatican City'],
  ]],
  ['Food', [
    ['Guacamole is made mostly from this fruit', 'Avocado'],
    ['This Italian dish stacks flat pasta sheets with sauce and cheese', 'Lasagna'],
    ['Kimchi is a staple of this country’s cuisine', 'Korea'],
    ['Made from crocus flowers, it is the most expensive spice by weight', 'Saffron'],
    ['This French cooking term means "everything in its place"', 'Mise en place'],
  ]],
  ['Animals', [
    ['The largest animal on Earth', 'The blue whale'],
    ['A group of lions is called this', 'A pride'],
    ['The fastest animal on Earth, reaching over 200 mph in a dive', 'The peregrine falcon'],
    ['Animals that eat only plants', 'Herbivores'],
    ['This eight-armed sea creature has three hearts', 'The octopus'],
  ]],
  ['Wordplay', [
    ['A word with the opposite meaning of another word', 'Antonym'],
    ['The number of letters in the English alphabet', '26'],
    ['A word that reads the same forwards and backwards, like "level"', 'Palindrome'],
    ['"Bonjour" means hello in this language', 'French'],
    ['The name of this punctuation mark: ;', 'Semicolon'],
  ]],
];

export function sampleGame() {
  const g = newGame('Starter Trivia');
  g.categories = DATA.map(([title, qs]) => ({
    id: uid('c'), title,
    questions: qs.map(([question, answer], i) => ({ id: uid('q'), points: (i + 1) * 100, question, answer, questionImage: null, answerImage: null, dailyDouble: false })),
  }));
  g.categories[1].questions[3].dailyDouble = true;
  g.final = { enabled: true, category: 'World Capitals', question: 'This city is the capital of Canada', answer: 'Ottawa' };
  return g;
}
