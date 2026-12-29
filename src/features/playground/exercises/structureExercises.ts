/**
 * JavaScript exercises on data structures and on what an algorithm costs. `exercises.test.ts`
 * proves that each solution passes and each starter code fails.
 */

import { bigO, dataStructures } from './lesson';
import type { Exercise } from './types';

/**
 * The finished function the Binary Search exercise gives the learner. It turns the array of a
 * check into a counted `read`, so a search that looks at too many values fails with a message
 * that says so: with the small inputs of a check, the result alone could not tell.
 */
const SEARCH_GIVEN_CODE = `// The checks call searchWithin. Leave it as it is.
// It lets your function read at most maxReads values of nums.
function searchWithin(maxReads, nums, target) {
  let reads = 0;
  function read(index) {
    reads++;
    if (reads > maxReads) throw new Error('Too many reads: this check allows ' + maxReads);
    return nums[index];
  }
  return binarySearch(nums.length, read, target);
}
`;

export const structureExercises: Exercise[] = [
  {
    id: 'merge-two-sorted-lists',
    title: 'Merge Two Sorted Lists',
    language: 'javascript',
    level: 'easy',
    summary: 'Join two sorted linked lists into one sorted list and return its first node.',
    teaches: [dataStructures('Linked Lists')],
    task: `Write \`mergeLists(a, b)\`. It gets the first nodes of two singly linked lists, each sorted from smallest to largest, and returns the first node of one sorted list that holds every value of both. A value that is in both lists appears twice in the result.

A node is a plain object \`{ val, next }\`, where \`next\` is the following node or \`null\` at the end. An empty list is \`null\`. The checks compare the list you return node by node, so you may reuse the nodes you were given or build new ones.`,
    starterCode: `// A node is { val, next }; next is the following node, or null at the end.
function mergeLists(a, b) {
  // Return the first node of one sorted list with the values of both
}
`,
    entry: 'mergeLists',
    checks: [
      {
        args: [
          { val: 1, next: { val: 4, next: null } },
          { val: 2, next: { val: 3, next: null } },
        ],
        expected: {
          val: 1,
          next: { val: 2, next: { val: 3, next: { val: 4, next: null } } },
        },
        explanation: '1 → 4 and 2 → 3 become 1 → 2 → 3 → 4.',
      },
      {
        args: [
          { val: 1, next: { val: 2, next: null } },
          { val: 1, next: null },
        ],
        expected: { val: 1, next: { val: 1, next: { val: 2, next: null } } },
        explanation: 'Both lists hold a 1, so the result holds two.',
      },
      {
        args: [null, { val: 5, next: null }],
        expected: { val: 5, next: null },
        explanation: 'Merging with an empty list leaves the other list as it is.',
      },
      { args: [null, null], expected: null, hidden: true },
      {
        args: [
          { val: 7, next: null },
          { val: -2, next: { val: 0, next: { val: 6, next: null } } },
        ],
        expected: { val: -2, next: { val: 0, next: { val: 6, next: { val: 7, next: null } } } },
        hidden: true,
      },
    ],
    hints: [
      'The smallest value of all is at the front of one of the two lists. Take that node, then ask the same question again.',
      'Keep a reference to the last node of the result, so the next node can be linked behind it.',
      "Start from a helper node that is not part of the answer: then the first real node needs no special case, and the result is the helper's `next`.",
      'When one list runs out, the rest of the other is already sorted. Link it on whole.',
    ],
    solution: {
      code: `// A node is { val, next }; next is the following node, or null at the end.
function mergeLists(a, b) {
  const start = { val: 0, next: null };
  let last = start;
  while (a !== null && b !== null) {
    if (a.val <= b.val) {
      last.next = a;
      a = a.next;
    } else {
      last.next = b;
      b = b.next;
    }
    last = last.next;
  }
  last.next = a !== null ? a : b;
  return start.next;
}
`,
      explanation:
        'Both lists are sorted, so the smallest value left is always at the front of one of them: compare the two fronts, link the smaller node behind the result, and move on in the list it came from. `start` is a helper node that only gives the first link a place to go, so the answer begins at `start.next`. When one list runs out, the rest of the other is linked on whole. Each node is looked at once and none is made, so the cost is one pass over both lists and three variables.',
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'days-until-warmer',
    title: 'Days Until a Warmer One',
    language: 'javascript',
    level: 'medium',
    summary: 'For each day, count how many days pass until a warmer one comes.',
    teaches: [dataStructures('Stacks')],
    task: `Write \`daysUntilWarmer(temps)\`. It gets an array with one temperature for each day, in order, and returns an array of the same length. For each day it holds the number of days until the first later day that is warmer, or \`0\` if no later day is.

A day with the same temperature is not warmer.`,
    starterCode: `function daysUntilWarmer(temps) {
  // For each day, return how many days pass until a warmer one, or 0
}
`,
    entry: 'daysUntilWarmer',
    checks: [
      {
        args: [[20, 23, 21, 19, 22, 25]],
        expected: [1, 4, 2, 1, 1, 0],
        explanation:
          'Day 1 has 23, and the first later day above 23 is day 5: four days on. Nothing comes after day 5.',
      },
      {
        args: [[30, 28, 25]],
        expected: [0, 0, 0],
        explanation: 'It only gets colder, so no day has a warmer one after it.',
      },
      {
        args: [[15, 15, 16]],
        expected: [2, 1, 0],
        explanation: 'The second 15 is not warmer than the first, so the first waits for the 16.',
      },
      { args: [[]], expected: [], hidden: true },
      { args: [[9]], expected: [0], hidden: true },
      { args: [[10, 8, 6, 7, 9, 11]], expected: [5, 3, 1, 1, 1, 0], hidden: true },
    ],
    hints: [
      'A day that has not found a warmer one yet is waiting. Which waiting days does a new, warmer day answer?',
      'Keep the indices of the waiting days on a stack: an array you only push to and pop from. Their temperatures never rise from the bottom to the top.',
      "While today is warmer than the day on top of the stack, pop that day: its answer is today's index minus its own. Then push today.",
    ],
    solution: {
      code: `function daysUntilWarmer(temps) {
  const days = temps.map(() => 0);
  const waiting = []; // indices of days still without a warmer one
  for (let today = 0; today < temps.length; today++) {
    while (waiting.length > 0 && temps[today] > temps[waiting[waiting.length - 1]]) {
      const day = waiting.pop();
      days[day] = today - day;
    }
    waiting.push(today);
  }
  return days;
}
`,
      explanation:
        'Every day waits on a stack until a warmer one comes. The day on top is the most recent and the coldest still waiting, so a new day only has to be compared with the top: while it is warmer, it answers that day and pops it, and at the first day it does not beat it can stop. Days left on the stack at the end keep their 0. Each day is pushed once and popped at most once, so the cost grows in step with the number of days, where comparing every day with every later one grows with its square.',
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'binary-tree-level-order',
    title: 'Binary Tree Level by Level',
    language: 'javascript',
    level: 'medium',
    summary:
      "List a binary tree's values level by level, from the root down, one array for each level.",
    teaches: [dataStructures('Binary Trees'), dataStructures('Queues')],
    task: `Write \`levelOrder(root)\`. It gets the root of a binary tree and returns an array with one array for each level: first the root's value, then the values of its children, then those of their children, and so on. Within a level the values go from left to right.

A node is a plain object \`{ val, left, right }\`, where \`left\` and \`right\` are nodes or \`null\`. An empty tree is \`null\`, and its result is an empty array.`,
    starterCode: `// A node is { val, left, right }; left and right are nodes or null.
function levelOrder(root) {
  // Return one array of values for each level, from the root down
}
`,
    entry: 'levelOrder',
    checks: [
      {
        args: [
          {
            val: 3,
            left: { val: 9, left: null, right: null },
            right: {
              val: 20,
              left: { val: 15, left: null, right: null },
              right: { val: 7, left: null, right: null },
            },
          },
        ],
        expected: [[3], [9, 20], [15, 7]],
        explanation: 'The root, then its two children, then the two children of 20.',
      },
      {
        args: [
          {
            val: 1,
            left: { val: 2, left: { val: 4, left: null, right: null }, right: null },
            right: { val: 3, left: null, right: { val: 5, left: null, right: null } },
          },
        ],
        expected: [[1], [2, 3], [4, 5]],
        explanation: '4 and 5 have different parents, and both are on the third level.',
      },
      { args: [null], expected: [], explanation: 'An empty tree has no levels.' },
      { args: [{ val: 6, left: null, right: null }], expected: [[6]], hidden: true },
      {
        args: [
          {
            val: 1,
            left: {
              val: 2,
              left: null,
              right: { val: 3, left: { val: 4, left: null, right: null }, right: null },
            },
            right: null,
          },
        ],
        expected: [[1], [2], [3], [4]],
        hidden: true,
      },
    ],
    hints: [
      'Put the root in a queue: an array you add to at the back and take from at the front. When you take a node out, add its children.',
      'The queue then hands nodes out level by level. What is missing is where one level ends and the next begins.',
      'At the start of a level, the queue holds exactly the nodes of that level. Note its length first, and take out that many.',
    ],
    solution: {
      code: `// A node is { val, left, right }; left and right are nodes or null.
function levelOrder(root) {
  const levels = [];
  const queue = root === null ? [] : [root];
  while (queue.length > 0) {
    const size = queue.length;
    const values = [];
    for (let i = 0; i < size; i++) {
      const node = queue.shift();
      values.push(node.val);
      if (node.left !== null) queue.push(node.left);
      if (node.right !== null) queue.push(node.right);
    }
    levels.push(values);
  }
  return levels;
}
`,
      explanation:
        "A queue hands nodes back in the order they were added, so a node's children come out after every node that was already waiting, which is level by level (this is breadth-first search). At the start of each turn the queue holds one whole level and nothing else, so its length says how many nodes to take before the next level begins. Every node is added once and taken once. The memory it needs is the widest level of the tree, where a recursive walk needs its depth.",
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'longest-stretch-without-repeats',
    title: 'Longest Stretch Without a Repeat',
    language: 'javascript',
    level: 'medium',
    summary: 'Find how long the longest stretch of a string is in which no character repeats.',
    teaches: [dataStructures('Sets'), bigO('Common Complexities', 'common-complexities')],
    task: `Write \`longestStretch(text)\`. It gets a string and returns the length of its longest stretch in which every character is different. A stretch is a run of neighbouring characters: you cannot skip one.

Capital and small letters are different characters, and a space is a character too. An empty string gives \`0\`.`,
    starterCode: `function longestStretch(text) {
  // Return the length of the longest stretch without a repeated character
}
`,
    entry: 'longestStretch',
    checks: [
      {
        args: ['abcabcbb'],
        expected: 3,
        explanation: '"abc" has three different characters. Any longer stretch repeats one.',
      },
      { args: ['bbbb'], expected: 1, explanation: 'Two neighbours are always the same b.' },
      {
        args: ['pwwkew'],
        expected: 3,
        explanation: '"wke" is the longest. "pwke" is not a stretch, because it skips a w.',
      },
      {
        args: ['abba'],
        expected: 2,
        explanation: '"ab" and "ba". At the last a, the stretch already begins after the first b.',
      },
      { args: [''], expected: 0, hidden: true },
      { args: ['a bA'], expected: 4, hidden: true },
      { args: ['dvdf'], expected: 3, hidden: true },
    ],
    hints: [
      'Checking every stretch works, but it looks at the same characters again and again. Try to do it in one pass.',
      'Keep a stretch that has no repeat, and the characters in it in a Set. Let it grow by one character on the right each turn.',
      'When the new character is already in the Set, remove characters from the left of the stretch until it is gone. Then add the new one.',
    ],
    solution: {
      code: `function longestStretch(text) {
  const inStretch = new Set();
  let start = 0;
  let longest = 0;
  for (let end = 0; end < text.length; end++) {
    while (inStretch.has(text[end])) {
      inStretch.delete(text[start]);
      start++;
    }
    inStretch.add(text[end]);
    longest = Math.max(longest, end - start + 1);
  }
  return longest;
}
`,
      explanation:
        'Keep one stretch that never holds a repeat, and a Set of its characters, which can say in one step, on average, whether it holds a given one. The right end moves one character each turn, and if that character is already in the Set, the left end moves up until it is gone (this is called a sliding window). There is a loop inside a loop, and still the cost is O(n) and not O(n²): the left end only ever moves forward, so over the whole run it takes at most n steps. Trying every start with every end would look at the same characters again and again.',
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'binary-search',
    title: 'Binary Search',
    language: 'javascript',
    level: 'easy',
    summary: 'Find a number in a sorted array while looking at only a few of its values.',
    teaches: [
      bigO('Algorithm Analysis', 'algorithm-analysis'),
      bigO('Common Complexities', 'common-complexities'),
    ],
    task: `Write \`binarySearch(length, read, target)\`. It searches a sorted array of different integers and returns the index of \`target\`, or \`-1\` if it is not there.

You do not get the array itself. \`length\` is how many values it has, and \`read(i)\` returns the value at index \`i\`. The values go from smallest to largest.

Each check allows only a few calls of \`read\`: too few to look at every value, and twice as many as a binary search needs when it reads one value each turn. One call more ends the check with an error.

\`searchWithin(maxReads, nums, target)\` is already written below yours. Leave it as it is. The checks call \`searchWithin\`, which counts the reads, calls your function and returns what it returns.`,
    starterCode: `// read(i) returns the value at index i. The values go from smallest to largest.
function binarySearch(length, read, target) {
  // Return the index of target, or -1 if it is not there
}

${SEARCH_GIVEN_CODE}`,
    entry: 'searchWithin',
    checks: [
      {
        args: [8, [2, 5, 8, 12, 16, 23, 38, 41, 56, 60, 72, 77, 81, 90, 95], 81],
        expected: 12,
        explanation:
          '81 is at index 12. Halving 15 values leaves 7, 3, 1 and then none, so 4 reads are enough.',
      },
      {
        args: [8, [2, 5, 8, 12, 16, 23, 38, 41, 56, 60, 72, 77, 81, 90, 95], 80],
        expected: -1,
        explanation:
          '80 would be between 77 and 81. Finding out that it is missing takes 4 reads too.',
      },
      { args: [2, [7], 7], expected: 0, explanation: 'One value, and it is the target.' },
      { args: [8, [1, 3, 4, 6, 9, 11, 14, 18, 20, 21, 25, 30], 1], expected: 0, hidden: true },
      { args: [8, [1, 3, 4, 6, 9, 11, 14, 18, 20, 21, 25, 30], 30], expected: 11, hidden: true },
      { args: [0, [], 4], expected: -1, hidden: true },
    ],
    hints: [
      'Read the value in the middle. If it is smaller than the target, the target can only be to its right. If it is larger, only to its left.',
      'Keep two indices, `low` and `high`, for the part that can still hold the target. The middle is `Math.floor((low + high) / 2)`.',
      'After a read, move `low` to `middle + 1` or `high` to `middle - 1`. When `low` is past `high`, nothing is left and the target is not there.',
    ],
    solution: {
      code: `// read(i) returns the value at index i. The values go from smallest to largest.
function binarySearch(length, read, target) {
  let low = 0;
  let high = length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const value = read(middle);
    if (value === target) return middle;
    if (value < target) low = middle + 1;
    else high = middle - 1;
  }
  return -1;
}

${SEARCH_GIVEN_CODE}`,
      explanation:
        'The values are sorted, so one look at the middle rules out half of them: everything to its left if it is too small, everything to its right if it is too large. `low` and `high` hold the part that is left, and when they cross, nothing is left. Halving is why this is O(log n): 15 values need at most 4 reads, and a million need at most 20. Looking at the values one after the other is O(n), and the checks do not allow that many reads.',
    },
    suggestedLens: 'stack-heap',
  },
];
