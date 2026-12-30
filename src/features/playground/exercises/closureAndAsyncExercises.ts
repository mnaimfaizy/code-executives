/**
 * JavaScript exercises on what a closure keeps, and on timers, promises and the event loop.
 * `exercises.test.ts` proves that each solution passes and each starter code fails.
 *
 * A check passes plain values in and compares a plain value, and here the learner writes
 * functions that take or return functions and promises. So each exercise gives the learner one
 * finished function that the checks call: it uses the learner's code and returns what happened
 * as plain data.
 *
 * In a check, timers run on the tracer's virtual clock. They take no real time, and the
 * milliseconds that `performance.now()` measures between them are exact.
 */

import { dataStructures, javaScript } from './lesson';
import type { Exercise } from './types';

const COUNTER_GIVEN_CODE = `// The checks call runCounters. Leave it as it is.
// It makes two counters, makes sure they hold only up and value, and calls their functions:
// runCounters(0, 10, [["first", "up"]]).
function runCounters(firstStart, secondStart, calls) {
  const first = createCounter(firstStart);
  const second = createCounter(secondStart);
  for (const counter of [first, second]) {
    for (const key in counter) {
      if (key !== 'up' && key !== 'value') throw new Error('Other code can reach ' + key);
    }
  }
  const results = [];
  for (const [counter, name] of calls) {
    const call = counter === 'first' ? first[name] : second[name];
    results.push(call()); // called on its own, so "this" is not the counter
  }
  return results;
}
`;

const CHANNEL_GIVEN_CODE = `// The checks call runChannel. Leave it as it is.
// It makes one channel and one listener for each name, and returns what the listeners heard.
// actions is a list such as [["listen", "Ana"], ["send", "hello"], ["stop", "Ana"]].
function runChannel(actions) {
  const channel = createChannel();
  const stops = {};
  const heard = [];
  for (const [action, value] of actions) {
    if (action === 'listen') {
      stops[value] = channel.listen((message) => heard.push(value + ': ' + message));
    } else if (action === 'stop') {
      stops[value]();
    } else {
      channel.send(value);
    }
  }
  return heard;
}
`;

const MEMOIZE_GIVEN_CODE = `// The checks call runMemoized. Leave it as it is.
// It memoizes a function that squares a number, calls it once for each input,
// and returns the results and how often the function itself had to run.
function runMemoized(inputs) {
  let runs = 0;
  const square = memoize((n) => {
    runs++;
    return n * n;
  });
  const results = inputs.map((input) => square(input));
  return { results, runs };
}
`;

const WAIT_GIVEN_CODE = `// The checks call timeWaitFor. Leave it as it is.
// It waits for your promise and returns its value and the milliseconds that went by.
async function timeWaitFor(ms, value) {
  const start = performance.now();
  const result = await waitFor(ms, value);
  return { value: result, ms: performance.now() - start };
}
`;

const DEBOUNCE_GIVEN_CODE = `// The checks call runDebounced. Leave it as it is.
// It calls your debounced function at the given times, and returns when save ran and with what.
// calls is a list of [time in ms, text], such as [[0, "h"], [50, "hi"]].
function runDebounced(ms, calls) {
  const start = performance.now();
  const saved = [];
  const save = (text) => saved.push([performance.now() - start, text]);
  const debounced = debounce(save, ms);
  let last = 0;
  for (const [time, text] of calls) {
    setTimeout(() => debounced(text), time);
    last = time;
  }
  // Answer well after the last call, when nothing can be waiting any more
  return new Promise((resolve) => setTimeout(() => resolve(saved), last + ms * 2));
}
`;

const LOAD_GIVEN_CODE = `// The checks call timeLoadAll. Leave it as it is.
// It makes one loader for each [name, ms]: a function that returns a promise for the name,
// fulfilled after that many milliseconds. It returns your results and the time they took.
async function timeLoadAll(items) {
  const loaders = items.map(([name, ms]) => {
    return () => new Promise((resolve) => setTimeout(() => resolve(name), ms));
  });
  const start = performance.now();
  const results = await loadAll(loaders);
  return { results, ms: performance.now() - start };
}
`;

export const closureAndAsyncExercises: Exercise[] = [
  {
    id: 'private-counter',
    title: 'A Counter Nobody Else Can Change',
    language: 'javascript',
    level: 'easy',
    summary: 'Make counters that each keep their own count where no other code can reach it.',
    teaches: [javaScript('Memory Heap & Objects')],
    task: `Write \`createCounter(start)\`. It returns an object with two functions: \`up()\` adds 1 to the count and returns the new count, and \`value()\` returns the count without changing it. The count begins at \`start\`.

Keep the count in a variable of \`createCounter\`, not in the object, so that only \`up\` and \`value\` can reach it. Each call of \`createCounter\` makes a counter of its own.

\`runCounters(firstStart, secondStart, calls)\` is already written below yours. Leave it as it is. The checks call \`runCounters\`: it makes two counters, makes sure that each holds only \`up\` and \`value\`, calls their functions in the given order and returns what each call returned. It takes a function out of the object before it calls it, so \`this\` does not lead to the counter.`,
    starterCode: `function createCounter(start) {
  // Return { up, value }, two functions that share one count
}

${COUNTER_GIVEN_CODE}`,
    entry: 'runCounters',
    checks: [
      {
        args: [
          0,
          10,
          [
            ['first', 'up'],
            ['first', 'up'],
            ['first', 'value'],
          ],
        ],
        expected: [1, 2, 2],
        explanation: 'The count is still there after createCounter has returned, and it goes up.',
      },
      {
        args: [
          0,
          10,
          [
            ['first', 'up'],
            ['second', 'up'],
            ['first', 'value'],
            ['second', 'value'],
          ],
        ],
        expected: [1, 11, 1, 11],
        explanation: 'Two counters, two counts: one going up leaves the other alone.',
      },
      {
        args: [5, 5, [['second', 'value']]],
        expected: [5],
        explanation: 'A new counter begins at its start value.',
      },
      {
        args: [
          -1,
          3,
          [
            ['second', 'value'],
            ['first', 'up'],
            ['second', 'up'],
            ['first', 'up'],
            ['second', 'value'],
          ],
        ],
        expected: [3, 0, 4, 1, 4],
        hidden: true,
      },
    ],
    hints: [
      'A function can use the variables of the function it was written in, also after that function has returned. That is a closure.',
      'Declare the count with `let` inside `createCounter`, or use the parameter `start` itself. Write `up` and `value` inside `createCounter` too.',
      'Every call of `createCounter` makes new variables, so two counters never share a count. A variable outside `createCounter` would be shared.',
    ],
    solution: {
      code: `function createCounter(start) {
  let count = start;
  return {
    up() {
      count++;
      return count;
    },
    value() {
      return count;
    },
  };
}

${COUNTER_GIVEN_CODE}`,
      explanation:
        "`up` and `value` are written inside `createCounter`, so they can use its variable `count`, and they keep it after `createCounter` has returned: a function together with the variables it keeps is a closure. The object holds only the two functions, so there is no property that other code could set. Each call of `createCounter` makes a new `count`, which is why the counters do not disturb each other. Watch a check with the Stack & Heap lens: `createCounter`'s frame leaves the stack, and its variables stay on the heap for as long as a function needs them.",
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'listener-cleanup',
    title: 'Let the Listener Go',
    language: 'javascript',
    level: 'medium',
    summary: 'Build a channel whose listeners can stop listening, so that nothing keeps them.',
    teaches: [javaScript('Memory Leaks')],
    task: `Write \`createChannel()\`. It returns an object with two functions:

\`listen(listener)\` adds a function to the channel and returns a new function that takes it off again. Calling that function a second time changes nothing.

\`send(message)\` calls every listener that is still on the channel with the message, in the order they were added.

\`runChannel(actions)\` is already written below yours. Leave it as it is. The checks call \`runChannel\`: it makes one channel, adds a listener for each name, and returns everything the listeners heard.`,
    starterCode: `function createChannel() {
  // Return { listen, send }. listen returns a function that takes the listener off again.
}

${CHANNEL_GIVEN_CODE}`,
    entry: 'runChannel',
    checks: [
      {
        args: [
          [
            ['listen', 'Ana'],
            ['listen', 'Ben'],
            ['send', 'hello'],
          ],
        ],
        expected: ['Ana: hello', 'Ben: hello'],
        explanation: 'Both listen, and Ana was added first.',
      },
      {
        args: [
          [
            ['listen', 'Ana'],
            ['listen', 'Ben'],
            ['stop', 'Ana'],
            ['send', 'hello'],
          ],
        ],
        expected: ['Ben: hello'],
        explanation: 'Ana has stopped listening, and Ben has not.',
      },
      {
        args: [
          [
            ['listen', 'Ana'],
            ['listen', 'Ben'],
            ['stop', 'Ana'],
            ['stop', 'Ana'],
            ['send', 'hello'],
          ],
        ],
        expected: ['Ben: hello'],
        explanation: 'Stopping Ana twice must not take Ben off as well.',
      },
      { args: [[['send', 'hello']]], expected: [], hidden: true },
      {
        args: [
          [
            ['listen', 'Ana'],
            ['send', 'one'],
            ['stop', 'Ana'],
            ['send', 'two'],
            ['listen', 'Ana'],
            ['send', 'three'],
          ],
        ],
        expected: ['Ana: one', 'Ana: three'],
        hidden: true,
      },
    ],
    hints: [
      'Keep the listeners in an array or a Set that belongs to `createChannel`, so both functions can reach it.',
      'The function that `listen` returns is written inside `listen`, so it still knows which listener it has to take off.',
      '`indexOf` gives -1 for a listener that is no longer in an array, and `splice(-1, 1)` removes the last item. Test for -1, or use a Set: its `delete` does nothing when the value is not there.',
    ],
    solution: {
      code: `function createChannel() {
  const listeners = new Set();
  return {
    listen(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    send(message) {
      for (const listener of listeners) listener(message);
    },
  };
}

${CHANNEL_GIVEN_CODE}`,
      explanation:
        'The channel keeps its listeners in a Set, which hands them back in the order they were added. `listen` returns a function that remembers its own `listener`, so the caller can take it off without looking for it, and `delete` does nothing the second time. This matters for memory: a listener that stays in the Set keeps everything it uses alive, for as long as the channel itself lives. Returning the cleanup from the function that adds the listener puts the two side by side, which makes it hard to forget one.',
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'memoize',
    title: 'Remember the Answer',
    language: 'javascript',
    level: 'medium',
    summary: 'Wrap a function so that it runs only once for each different input.',
    teaches: [javaScript('Memory Heap & Objects'), dataStructures('Hash Tables')],
    task: `Write \`memoize(fn)\`. It gets a function that takes one argument, and returns a new function that gives the same results. The first time the new function gets an argument, it calls \`fn\` and remembers the result. When it gets the same argument again, it returns the remembered result and does not call \`fn\`.

The number \`1\` and the string \`"1"\` are two different arguments, and \`0\` is a result worth remembering like any other.

\`runMemoized(inputs)\` is already written below yours. Leave it as it is. The checks call \`runMemoized\`: it memoizes a function that squares a number, calls it once for each input, and returns the results and how often the function itself ran.`,
    starterCode: `function memoize(fn) {
  // Return a function that calls fn only once for each different argument
}

${MEMOIZE_GIVEN_CODE}`,
    entry: 'runMemoized',
    checks: [
      {
        args: [[4, 4, 4]],
        expected: { results: [16, 16, 16], runs: 1 },
        explanation: 'Three calls with the same input need one run.',
      },
      {
        args: [[2, 3, 2, 3]],
        expected: { results: [4, 9, 4, 9], runs: 2 },
        explanation: 'Two different inputs, so two runs.',
      },
      {
        args: [[0, 0]],
        expected: { results: [0, 0], runs: 1 },
        explanation: '0 was remembered. Ask whether there is a result, not whether it is truthy.',
      },
      { args: [[]], expected: { results: [], runs: 0 }, hidden: true },
      { args: [[1, '1', 1]], expected: { results: [1, 1, 1], runs: 2 }, hidden: true },
    ],
    hints: [
      'The new function needs a place for its results that is still there on the next call. A variable of `memoize` is.',
      'A Map goes from any argument to its result. The keys of a plain object are strings, so `1` and `"1"` would be the same key.',
      'Use `has` to ask whether an argument is known. `get` returns `undefined` for an unknown one, and a remembered result can be `0` or `false`.',
    ],
    solution: {
      code: `function memoize(fn) {
  const known = new Map();
  return (input) => {
    if (!known.has(input)) known.set(input, fn(input));
    return known.get(input);
  };
}

${MEMOIZE_GIVEN_CODE}`,
      explanation:
        'The Map is a variable of `memoize`, and the returned function keeps it after `memoize` has returned (a closure), so what one call stores the next call finds. `has` asks whether the input is known, which stays right when the remembered result is `0` or `false`. This trades memory for time: a known input costs one lookup, and the Map holds every input it has ever seen, for as long as the function exists. It is only safe for a function that always gives the same result for the same input.',
    },
    suggestedLens: 'stack-heap',
  },
  {
    id: 'wait-then-answer',
    title: 'Wait, Then Answer',
    language: 'javascript',
    level: 'easy',
    summary: 'Turn a timer into a promise that is fulfilled with a value after a given time.',
    teaches: [javaScript('Web APIs & Platform')],
    task: `Write \`waitFor(ms, value)\`. It returns a promise that is fulfilled with \`value\` after \`ms\` milliseconds.

\`timeWaitFor(ms, value)\` is already written below yours. Leave it as it is. The checks call \`timeWaitFor\`: it waits for your promise, and returns the value it got and the milliseconds that went by.`,
    starterCode: `function waitFor(ms, value) {
  // Return a promise that is fulfilled with value after ms milliseconds
}

${WAIT_GIVEN_CODE}`,
    entry: 'timeWaitFor',
    awaits: true,
    checks: [
      {
        args: [200, 'tea'],
        expected: { value: 'tea', ms: 200 },
        explanation: 'The value arrives after 200 ms, not at once.',
      },
      {
        args: [1500, [1, 2]],
        expected: { value: [1, 2], ms: 1500 },
        explanation: 'Any value can be passed on. The time comes from ms.',
      },
      { args: [30, 0], expected: { value: 0, ms: 30 }, hidden: true },
      { args: [1, 'now'], expected: { value: 'now', ms: 1 }, hidden: true },
    ],
    hints: [
      '`setTimeout` returns at once, and so does your function. What it returns is a promise: a stand-in for a value that comes later.',
      '`new Promise((resolve) => { … })` runs its function straight away and gives it `resolve`. The promise is fulfilled when `resolve` is called.',
      'Call `resolve(value)` in the callback of a `setTimeout` of `ms` milliseconds.',
    ],
    solution: {
      code: `function waitFor(ms, value) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), ms);
  });
}

${WAIT_GIVEN_CODE}`,
      explanation:
        'A timer reports by calling a function, and `await` needs a promise, so the promise is made around the timer: its `resolve` is called in the callback. Nothing stands still in between: `waitFor` returns the promise right away, and other code can run until the timer is due. When the callback runs, `resolve` fulfils the promise, and the code that waits for it joins the microtask queue. The same shape turns any older function that takes a callback into one you can `await`.',
    },
    suggestedLens: 'stack-queues',
  },
  {
    id: 'debounce',
    title: 'Save When the Typing Stops',
    language: 'javascript',
    level: 'medium',
    summary: 'Hold a function back until no new call has come for a given time.',
    teaches: [javaScript('Web APIs & Platform'), javaScript('Memory Heap & Objects')],
    task: `Write \`debounce(fn, ms)\`. It returns a new function that holds \`fn\` back: \`fn\` runs once \`ms\` milliseconds have passed without another call. A new call before then starts the wait again. When \`fn\` runs, it gets the argument of the latest call.

This is how a page saves what you type when you pause, and not at every key.

\`runDebounced(ms, calls)\` is already written below yours. Leave it as it is. The checks call \`runDebounced\`: it debounces a function named \`save\`, calls the debounced function at the given times, and returns the time and the text of every save.`,
    starterCode: `function debounce(fn, ms) {
  // Return a function that calls fn once no new call has come for ms milliseconds
}

${DEBOUNCE_GIVEN_CODE}`,
    entry: 'runDebounced',
    awaits: true,
    checks: [
      {
        args: [
          300,
          [
            [0, 'h'],
            [100, 'he'],
            [200, 'hey'],
          ],
        ],
        expected: [[500, 'hey']],
        explanation: 'Each key starts the wait again, so there is one save, 300 ms after the last.',
      },
      {
        args: [
          300,
          [
            [0, 'one'],
            [1000, 'two'],
          ],
        ],
        expected: [
          [300, 'one'],
          [1300, 'two'],
        ],
        explanation: 'The pause between the two calls is longer than 300 ms, so both are saved.',
      },
      {
        args: [50, [[20, 'a']]],
        expected: [[70, 'a']],
        explanation: 'A single call is held back as well.',
      },
      { args: [100, []], expected: [], hidden: true },
      {
        args: [
          100,
          [
            [0, 'a'],
            [90, 'b'],
            [180, 'c'],
            [400, 'd'],
          ],
        ],
        expected: [
          [280, 'c'],
          [500, 'd'],
        ],
        hidden: true,
      },
    ],
    hints: [
      '`setTimeout` returns a handle, and `clearTimeout(handle)` takes back a timer that has not run yet.',
      'Every call has to find the timer of the call before it. Keep its handle in a variable of `debounce`, outside the function you return.',
      'On each call, first clear the old timer, then set a new one that calls `fn` with the argument of this call. Clearing a timer that has already run does nothing.',
    ],
    solution: {
      code: `function debounce(fn, ms) {
  let timer;
  return (value) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(value), ms);
  };
}

${DEBOUNCE_GIVEN_CODE}`,
      explanation:
        'Every call takes back the timer of the call before it and sets a new one, so a timer only gets to run when no call has come for `ms` milliseconds. `timer` is a variable of `debounce`, not of the returned function: that is what lets one call find the timer of the last (a closure). The callback keeps the `value` of its own call, so the save that does run has the newest text. Clearing a timer that has run, or `undefined` on the very first call, does nothing, so no special case is needed.',
    },
    suggestedLens: 'stack-queues',
  },
  {
    id: 'load-together',
    title: 'Load Everything at Once',
    language: 'javascript',
    level: 'medium',
    summary: 'Start several loads at the same time and return their results in the original order.',
    teaches: [javaScript('Event Loop & Coordination')],
    task: `Write \`loadAll(loaders)\`. It gets an array of functions. Each one starts a load when you call it and returns a promise for its result. \`loadAll\` returns a promise that is fulfilled with an array of all the results, in the order of \`loaders\`, whichever is ready first.

Start every load right away: together they must take only as long as the slowest one, not as long as all of them one after the other.

\`timeLoadAll(items)\` is already written below yours. Leave it as it is. The checks call \`timeLoadAll\`: it makes a loader for each name and time, waits for your promise, and returns the results and the milliseconds that went by.`,
    starterCode: `function loadAll(loaders) {
  // Start every loader now, and return a promise for all the results
}

${LOAD_GIVEN_CODE}`,
    entry: 'timeLoadAll',
    awaits: true,
    checks: [
      {
        args: [
          [
            ['user', 200],
            ['posts', 500],
            ['photos', 300],
          ],
        ],
        expected: { results: ['user', 'posts', 'photos'], ms: 500 },
        explanation:
          'All three run at the same time, so the slowest decides: 500 ms. One after the other would take 1,000 ms.',
      },
      {
        args: [
          [
            ['slow', 400],
            ['fast', 100],
          ],
        ],
        expected: { results: ['slow', 'fast'], ms: 400 },
        explanation: 'fast is ready first, and its result still comes second.',
      },
      {
        args: [[['only', 50]]],
        expected: { results: ['only'], ms: 50 },
        explanation: 'One load takes its own time.',
      },
      { args: [[]], expected: { results: [], ms: 0 }, hidden: true },
      {
        args: [
          [
            ['a', 30],
            ['b', 30],
            ['c', 10],
            ['d', 20],
          ],
        ],
        expected: { results: ['a', 'b', 'c', 'd'], ms: 30 },
        hidden: true,
      },
    ],
    hints: [
      'A load begins when you call its function, not when you `await` its promise.',
      'With `await` inside a loop that also calls the loaders, the second load only begins when the first is done. Call all of them first.',
      '`loaders.map((load) => load())` starts them all and gives you an array of promises. `Promise.all` turns that array into one promise for an array of results, in the same order.',
    ],
    solution: {
      code: `function loadAll(loaders) {
  return Promise.all(loaders.map((load) => load()));
}

${LOAD_GIVEN_CODE}`,
      explanation:
        'Calling a loader is what starts it, so `map` starts them all before anything waits, and their timers run down side by side. `Promise.all` gives one promise that is fulfilled when the last of them is, with the results in the order of the array and not in the order they arrived. JavaScript still runs one piece of code at a time: it is the waiting that overlaps, not the code. If one of the promises is rejected, `Promise.all` is rejected at once with that error, and the other loads run on with nobody using their results.',
    },
    suggestedLens: 'stack-queues',
  },
  {
    id: 'event-loop-order',
    title: 'Be the Event Loop',
    language: 'javascript',
    level: 'medium',
    summary: 'Work out in which order the event loop runs a script and the callbacks it queues.',
    teaches: [
      javaScript('Task Queues & Priority'),
      javaScript('Event Loop & Coordination'),
      dataStructures('Queues'),
    ],
    task: `Write \`runOrder(script)\`. It plays the event loop: it gets a script and returns an array with the names of everything that runs, in the order it runs.

The script and every callback have the same shape: \`{ name, microtasks, tasks }\`. When one runs, it adds the callbacks in its \`microtasks\` to the end of the microtask queue and those in its \`tasks\` to the end of the task queue. Both are arrays, in order, and can be empty.

The rules: the script runs first. Whenever something has finished, every waiting microtask runs, also those that a microtask adds. Only when no microtask is left does one task run, and then the microtasks have their turn again. It ends when both queues are empty.`,
    starterCode: `// The script and each callback are { name, microtasks, tasks }.
function runOrder(script) {
  // Return the names in the order the event loop runs them
}
`,
    entry: 'runOrder',
    checks: [
      {
        args: [
          {
            name: 'script',
            microtasks: [{ name: 'promise', microtasks: [], tasks: [] }],
            tasks: [{ name: 'timer', microtasks: [], tasks: [] }],
          },
        ],
        expected: ['script', 'promise', 'timer'],
        explanation: 'The microtask runs before the task, whichever was queued first.',
      },
      {
        args: [
          {
            name: 'script',
            microtasks: [],
            tasks: [
              {
                name: 'timer 1',
                microtasks: [{ name: 'promise', microtasks: [], tasks: [] }],
                tasks: [],
              },
              { name: 'timer 2', microtasks: [], tasks: [] },
            ],
          },
        ],
        expected: ['script', 'timer 1', 'promise', 'timer 2'],
        explanation: 'After one task the microtasks have their turn, before the next task.',
      },
      {
        args: [
          {
            name: 'script',
            microtasks: [
              {
                name: 'first',
                microtasks: [{ name: 'third', microtasks: [], tasks: [] }],
                tasks: [],
              },
              { name: 'second', microtasks: [], tasks: [] },
            ],
            tasks: [{ name: 'timer', microtasks: [], tasks: [] }],
          },
        ],
        expected: ['script', 'first', 'second', 'third', 'timer'],
        explanation:
          'third is added at the end of the microtask queue, and still runs before the timer.',
      },
      {
        args: [{ name: 'alone', microtasks: [], tasks: [] }],
        expected: ['alone'],
        hidden: true,
      },
      {
        args: [
          {
            name: 'script',
            microtasks: [
              {
                name: 'm1',
                microtasks: [],
                tasks: [{ name: 't3', microtasks: [], tasks: [] }],
              },
            ],
            tasks: [
              {
                name: 't1',
                microtasks: [{ name: 'm2', microtasks: [], tasks: [] }],
                tasks: [{ name: 't4', microtasks: [], tasks: [] }],
              },
              { name: 't2', microtasks: [], tasks: [] },
            ],
          },
        ],
        expected: ['script', 'm1', 't1', 'm2', 't2', 't3', 't4'],
        hidden: true,
      },
    ],
    hints: [
      'Keep two arrays, one for each queue. Add at the end with `push` and take from the front with `shift`.',
      'Running is the same for the script, a microtask and a task: note the name, then add its callbacks to the two queues. Write that once, as a function.',
      'After the script and after every task, run microtasks until that queue is empty. Ask for its length again each turn, because a microtask can add more.',
    ],
    solution: {
      code: `// The script and each callback are { name, microtasks, tasks }.
function runOrder(script) {
  const order = [];
  const microtasks = [];
  const tasks = [];

  function run(callback) {
    order.push(callback.name);
    microtasks.push(...callback.microtasks);
    tasks.push(...callback.tasks);
  }

  function runMicrotasks() {
    while (microtasks.length > 0) run(microtasks.shift());
  }

  run(script);
  runMicrotasks();
  while (tasks.length > 0) {
    run(tasks.shift());
    runMicrotasks();
  }
  return order;
}
`,
      explanation:
        'There are two queues, each first in, first out, and one rule between them: a task may only start when no microtask is waiting. `runMicrotasks` looks at the length again on every turn, so microtasks added by a microtask run in the same go, before any task. That is why a chain of promises finishes before a timer of 0 ms, and also why microtasks that keep adding more would hold every task back for good. A real browser follows the same rule with more kinds of tasks, and it may also redraw the page between two of them.',
    },
    suggestedLens: 'stack-heap',
  },
];
