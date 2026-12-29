/**
 * The Python exercises. They carry what a JavaScript one does (`types.ts`), and their checks run
 * in Python (`runChecks.ts`). `pythonExercises.test.ts` proves each solution on a real `python3`.
 *
 * A function needs a statement in its body, so starter code holds `pass` where JavaScript has
 * only a comment.
 */

import { lesson } from './lesson';
import type { Exercise, ExerciseLesson } from './types';

const python = (section: string): ExerciseLesson =>
  lesson('python', section, `/python?section=${encodeURIComponent(section)}`);

/** The finished function that drives the learner's `Stock`: a check passes plain values only. */
const STOCK_GIVEN_CODE = `# The checks call this. Leave it as it is.
# operations is a list such as [["add", "apple", 5], ["count", "apple"]].
def run_stock(operations):
    stock = Stock()
    results = []
    for name, *args in operations:
        try:
            results.append(getattr(stock, name)(*args))
        except ValueError:
            results.append("ValueError")
    return results
`;

export const pythonExercises: Exercise[] = [
  {
    id: 'python-count-words',
    title: 'Count the Words',
    language: 'python',
    level: 'easy',
    summary: 'Count how many times each word appears in a text.',
    teaches: [python('Core Data Structures')],
    task: `Write \`count_words(text)\`. It gets a string of lower-case words and returns a dict that maps each word to the number of times it appears.

The words are separated by one or more spaces. A text with no words gives an empty dict.`,
    starterCode: `def count_words(text):
    # Return a dict from each word to how often it appears
    pass
`,
    entry: 'count_words',
    checks: [
      {
        args: ['the cat and the dog'],
        expected: { the: 2, cat: 1, and: 1, dog: 1 },
        explanation: '"the" appears twice, and every other word once.',
      },
      {
        args: ['to be  or not to be'],
        expected: { to: 2, be: 2, or: 1, not: 1 },
        explanation: 'Two spaces in a row do not make an empty word between them.',
      },
      { args: [''], expected: {}, explanation: 'A text with no words has nothing to count.' },
      { args: ['go go go'], expected: { go: 3 }, hidden: true },
      { args: ['  spam  '], expected: { spam: 1 }, hidden: true },
    ],
    hints: [
      '`text.split()`, with nothing between the brackets, splits at any run of spaces and never gives an empty word.',
      'Keep a dict from each word to the count so far, and add 1 each time you meet the word.',
      'A new word has no count yet, and `counts[word]` would raise a `KeyError`. `counts.get(word, 0)` gives 0 for it instead.',
    ],
    solution: {
      code: `def count_words(text):
    counts = {}
    for word in text.split():
        counts[word] = counts.get(word, 0) + 1
    return counts
`,
      explanation:
        'Split the text into words and keep a dict, a lookup table from a key to a value, with the count of each word so far. `counts.get(word, 0)` gives that count, or 0 for a word that is not in the dict yet, so new and known words take the same line. The cost is one pass over the words, plus memory for one entry per different word.',
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'python-unique-in-order',
    title: 'Remove Duplicates, Keep the Order',
    language: 'python',
    level: 'easy',
    summary: 'Keep the first of every repeated value in a list, without changing the order.',
    teaches: [python('Core Data Structures')],
    task: `Write \`unique_in_order(items)\`. It gets a list of numbers or strings and returns a new list that holds each value once.

The values stay in the order in which they first appear in \`items\`.`,
    starterCode: `def unique_in_order(items):
    # Return a new list with each value once, in the order they first appear
    pass
`,
    entry: 'unique_in_order',
    checks: [
      {
        args: [[3, 1, 3, 2, 1]],
        expected: [3, 1, 2],
        explanation: '3 comes first, then 1, then 2. The second 3 and the second 1 are left out.',
      },
      {
        args: [['pear', 'apple', 'pear', 'fig']],
        expected: ['pear', 'apple', 'fig'],
        explanation: 'Only the second "pear" is left out.',
      },
      { args: [[]], expected: [], explanation: 'An empty list has nothing to keep.' },
      { args: [[9, 9, 9]], expected: [9], hidden: true },
      { args: [[50, 40, 30, 20, 10]], expected: [50, 40, 30, 20, 10], hidden: true },
    ],
    hints: [
      '`list(set(items))` removes the duplicates, but a set does not keep the order.',
      'Use both: a set to ask whether a value was seen before, and a list for the result.',
      'For each value that is not in the set yet, add it to the set and append it to the list.',
    ],
    solution: {
      code: `def unique_in_order(items):
    seen = set()
    result = []
    for item in items:
        if item not in seen:
            seen.add(item)
            result.append(item)
    return result
`,
      explanation:
        'A set can say in one step, on average, whether it holds a value, but it does not keep an order. A list keeps the order, but `in` has to walk through it. Using one of each gives both: the set answers whether the value was seen before, and the list collects the first of every value. The cost is one pass over the items, plus memory for the set and the list.',
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'python-even-numbers-in-a-grid',
    title: 'Even Numbers in a Grid',
    language: 'python',
    level: 'easy',
    summary: 'Collect the even numbers of a list of rows into one flat list.',
    teaches: [python('Comprehensions')],
    task: `Write \`even_numbers(grid)\`. It gets a list of rows, where each row is a list of integers, and returns one flat list of all the even numbers.

Keep them in reading order: row by row, and from left to right in each row. A row can be empty, and 0 is even.`,
    starterCode: `def even_numbers(grid):
    # Return one flat list of the even numbers, row by row
    pass
`,
    entry: 'even_numbers',
    checks: [
      {
        args: [
          [
            [1, 2, 3],
            [4, 5, 6],
            [7, 8, 9],
          ],
        ],
        expected: [2, 4, 6, 8],
        explanation: 'The first row gives 2, the second 4 and 6, the third 8.',
      },
      {
        args: [[[10, 7], [], [5, 0]]],
        expected: [10, 0],
        explanation: 'The empty row gives nothing, and 0 is even.',
      },
      { args: [[]], expected: [], explanation: 'A grid with no rows has no numbers.' },
      { args: [[[1, 3], [5]]], expected: [], hidden: true },
      { args: [[[-4, -3], [2]]], expected: [-4, 2], hidden: true },
    ],
    hints: [
      'A number is even when `number % 2 == 0`.',
      'Written as loops, it is a loop over the rows with a loop over the numbers of the row inside it.',
      'A list comprehension can hold both loops. They come in the same order as the nested loops, and the `if` comes last: `[number for row in grid for number in row if ...]`.',
    ],
    solution: {
      code: `def even_numbers(grid):
    return [number for row in grid for number in row if number % 2 == 0]
`,
      explanation:
        'A list comprehension builds a list from a loop in one expression. This one has two loops, read from left to right like nested loops: for every row, for every number in that row. The `if` at the end keeps only the numbers with no remainder when divided by 2. Every number is looked at once, and the only new memory is the list that is returned.',
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'python-read-the-numbers',
    title: 'Read the Numbers',
    language: 'python',
    level: 'easy',
    summary: 'Turn a list of strings into integers, with None for each string that is not one.',
    teaches: [python('Error Handling')],
    task: `Write \`to_numbers(texts)\`. It gets a list of strings and returns a list of the same length. Each string that \`int()\` can read becomes that integer, and any other string becomes \`None\`.

One bad string must not stop the rest from being read.`,
    starterCode: `def to_numbers(texts):
    # Return a list with an integer, or None, for each string
    pass
`,
    entry: 'to_numbers',
    checks: [
      {
        args: [['12', 'twelve', '7']],
        expected: [12, null, 7],
        explanation: 'int("twelve") raises a ValueError, so its place holds None. 7 is still read.',
      },
      {
        args: [['-4', '3.5']],
        expected: [-4, null],
        explanation: 'int() reads a minus sign, but not a decimal point in a string.',
      },
      { args: [[]], expected: [], explanation: 'No strings give an empty list.' },
      { args: [['', ' 8 ']], expected: [null, 8], hidden: true },
      { args: [['0', '--1', '007']], expected: [0, null, 7], hidden: true },
    ],
    hints: [
      '`int(text)` returns the integer, or raises a `ValueError` when the string is not one.',
      'Put `int(text)` in a `try` block, and handle the string that is not a number in `except ValueError`.',
      'The `try` belongs inside the loop. Around the whole loop, the first bad string would end it.',
    ],
    solution: {
      code: `def to_numbers(texts):
    numbers = []
    for text in texts:
        try:
            numbers.append(int(text))
        except ValueError:
            numbers.append(None)
    return numbers
`,
      explanation:
        'Asking `int()` to read the string and handling its failure is simpler than working out beforehand what `int()` accepts, such as signs and spaces. When it cannot read a string it raises a `ValueError`, and Python jumps to the matching `except` block, which records `None`. The `try` is inside the loop, so the loop goes on to the next string after a failure. Naming `ValueError` matters: a bare `except` would also hide mistakes in your own code.',
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'python-shop-stock',
    title: 'Stock of a Shop',
    language: 'python',
    level: 'medium',
    summary: 'Build a class that counts items in stock and refuses to remove more than there are.',
    teaches: [python('OOP'), python('Error Handling')],
    task: `Complete the class \`Stock\`, which counts the items a shop has. \`add(item, quantity)\` adds that many of the item. \`remove(item, quantity)\` takes that many away, and raises a \`ValueError\` when there are fewer in stock, without changing anything. \`count(item)\` returns how many there are, and 0 for an item that was never added.

Every quantity is 1 or more. \`add\` and \`remove\` return nothing.

The checks call \`run_stock(operations)\`, which is already written below the class: it makes one \`Stock\`, calls the operations in order and returns the list of what each call returned, with \`None\` for a call that returned nothing and the string \`"ValueError"\` for a call that raised one.`,
    starterCode: `class Stock:
    def __init__(self):
        # Set up an empty stock
        pass

    def add(self, item, quantity):
        # Add quantity of item
        pass

    def remove(self, item, quantity):
        # Take quantity of item away, or raise a ValueError if there are fewer
        pass

    def count(self, item):
        # Return how many of item there are
        pass


${STOCK_GIVEN_CODE}`,
    entry: 'run_stock',
    checks: [
      {
        args: [
          [
            ['add', 'apple', 5],
            ['remove', 'apple', 2],
            ['count', 'apple'],
          ],
        ],
        expected: [null, null, 3],
        explanation: '5 apples were added and 2 removed, which leaves 3.',
      },
      {
        args: [
          [
            ['add', 'pear', 1],
            ['remove', 'pear', 4],
            ['count', 'pear'],
          ],
        ],
        expected: [null, 'ValueError', 1],
        explanation: 'There is 1 pear, so removing 4 raises a ValueError and the pear stays.',
      },
      {
        args: [
          [
            ['count', 'fig'],
            ['remove', 'fig', 1],
          ],
        ],
        expected: [0, 'ValueError'],
        explanation: 'An item that was never added counts as 0, so none of it can be removed.',
      },
      {
        args: [
          [
            ['add', 'apple', 2],
            ['add', 'plum', 7],
            ['add', 'apple', 3],
            ['remove', 'apple', 5],
            ['count', 'apple'],
            ['count', 'plum'],
          ],
        ],
        expected: [null, null, null, null, 0, 7],
        hidden: true,
      },
    ],
    hints: [
      'Give each `Stock` a dict of its own in `__init__`, from the name of an item to its quantity: `self.quantities = {}`.',
      '`self.quantities.get(item, 0)` is 0 for an item that was never added. Write `count` first and use it in the other two methods.',
      'In `remove`, compare before you change anything: `if quantity > self.count(item): raise ValueError(...)`.',
    ],
    solution: {
      code: `class Stock:
    def __init__(self):
        self.quantities = {}

    def add(self, item, quantity):
        self.quantities[item] = self.count(item) + quantity

    def remove(self, item, quantity):
        if quantity > self.count(item):
            raise ValueError(f"Not enough in stock: {item}")
        self.quantities[item] = self.count(item) - quantity

    def count(self, item):
        return self.quantities.get(item, 0)


${STOCK_GIVEN_CODE}`,
      explanation:
        'Each `Stock` keeps a dict of its own, made in `__init__`, from the name of an item to its quantity. Only `count` knows that a missing item means 0, and the other two methods ask it, so that rule stands in one place. `remove` checks before it changes anything: when it raises the `ValueError`, the stock is exactly as it was, and the caller decides what to do about it. Every method takes a constant number of steps on average, because it looks up one key in the dict.',
    },
    suggestedLens: 'stack-heap',
  },
];
