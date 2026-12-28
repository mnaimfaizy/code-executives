# The box is empty. Why does an answer still come?

- Module / section: rxjs › Operators
- Story id: `the-box-is-empty`
- Question: The search box is empty. Why does an answer still come?
- Sources: `docs/RESEARCH/RxJS_ A Comprehensive Guide.md` › Chapter 3 (`map`, `filter`), Chapter 4 (`switchMap`) and Case Study 1 (the search bar). Two of its sentences contradict the story and are corrected first, see "Prerequisites". Runs of the story's code with RxJS 7.8.2, RxJS's documentation and its source supply the rest, see "Claim sources". Quiz: supports `rxjs-q01`, `rxjs-q20` and `rxjs-q31`; two new questions, `rxjs-q32` and `rxjs-q33`.
- Status: draft, waiting for the owner's approval
- Ticket: #283

## Decided by the owner

1. **Focus "The cleared box".** The search box is empty, but an answer still comes, because `filter` hides the empty text from `switchMap`. The title is "The box is empty. Why does an answer still come?"
2. **The fix stands below the story**, as text and corrected lines, not as a beat. `filter` goes, and `switchMap` returns `of([])` for a text shorter than 2.
3. **The drawing is "Boxes on time lines".** Time runs from left to right in ms, with one line per step: typed, after map, after filter, search for rx, search for rxjs, output. Values are small boxes with the real text (`'RX'`, `'rx'`, `''`). The same moment has the same x position. Where `filter` stops a value, the reason is written ("0 characters, stopped"). A stopped search is cut off and says "stopped", and a finished one ends with its answer. The code stands beside it with the current line marked. No marbles, and no letters that stand for a text.
4. **2D only.**
5. The story **replaces `Operators2D`**. The tool's file goes. It has no tests. The page links to the marble diagram tool in the Visualization Tool section. Lost are the only animations of `scan`, `delay`, `tap`, `distinct` and `pluck`, and the SVG export on this page. The text cards, `MarbleDiagram2D` and the marble diagram tool stay.
6. **Two quiz questions**: q32 on the cleared box, q33 on the old fetch request that keeps running.
7. **One RxJS corrections pull request comes first**, with all 81 corrections. These are the 88 of the research without C1 to C7, which are in the tool that goes.

The owner also approved the outline: the 11 beats below, in this order. Each search takes 300 ms and is a timer, and the page says so. The line with `tap({ unsubscribe })` stays, because it proves the stop. Below the story, the page also says that a plain `fetch` runs on after the stop and that `fromFetch` cancels it, and it links to the marble diagram tool.

**The takeaway**, shown under the story (to be approved with this spec, open question 1): "`switchMap` stops the old search only when a new value reaches it. A value that `filter` stops never gets there. So let the empty text through, and answer it inside `switchMap`."

## Prerequisites

The corrections pull request (decision 7) is merged before the story is built. All lines were checked against `origin/main` at 41308fb. `S/` is `src/features/rxjs/components/sections/`, `V/` is `src/features/rxjs/components/visualizations/2d/`. Page text is shown as a visitor reads it, without HTML tags and without the escape signs in code samples.

**How to read the tables.** The ids are those of the research. **★** marks a text that the story would contradict: nine of the 81, and X1. The last column says how sure the correction is:

- **Run**: I ran the new sample, or the behaviour behind the new text, with RxJS 7.8.2 (`samples.cjs`). Servers, `ajax` and `fetch` are stand-ins.
- **Doc**: RxJS's documentation or source, or another document that is named.
- **Read**: it follows from reading the code. It wasn't run.

X1 to X3 aren't in the research. I found them while checking (open question 2).

### `S/AdvancedOperators.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| A14 | 84 | `// You can't directly subscribe to nested Observables` | `// You would have to subscribe inside a subscription` | Read: the sample does it two lines later |
| A8 | 195 | `import { switchMap, fromEvent } from 'rxjs';` | `import { debounceTime, fromEvent, map, switchMap } from 'rxjs';` | Read: the sample uses both |
| A9 | 212, 269, 486, 672, 678, 746, 839, 840 | `response.data` | `response.response` | Doc: `AjaxResponse.ts` has `response` and no `data` |
| A7 ★ | 222 | "Previous requests are cancelled" | "The previous inner Observable is unsubscribed. ajax and fromFetch then abort the request, a plain fetch() doesn't" | Run (fetch, fromFetch). Doc: `ajax.ts` |
| A1 ★ | 248-249 | "Inner c: --10-11-12--\|", "Output: -----1--6-----10-11-12--\|" | "Inner c: --A-B-C--\|", "Output: ----1--2--6--7--A-B-C--\|" | Run |
| A4 ★ | 284-296 | `// Don't search for empty queries`, `filter(query => query.length > 2),` | Sample 1 below | Run |
| A5 | 290-294 | `startWith({ loading: true }),`, `map(results => ({ query, results, loading: false }))` | Sample 1 below | Run: today the loading object goes through `map` too, so `loading` is never true |
| A3 | 433-435 | "Inner c: --10-11-12--\|", "Output: -----1--2-6-3-7-4-8-5-9-10-11-12--\|" | "Inner c: --A-B-C--\|", "Output: 1 at 4, 2 at 7, 3 and 6 at 10, 4 and 7 at 13, 5, 8 and A at 16, B at 18, 9 at 19, C at 20, end at 23" | Run. Values at the same time can't be drawn with one character each |
| A3 | 589-591 | "Inner c: --10-11-12--\|", "Output: -----1--2--3--4--5----6--7--8--9----10-11-12--\|" | "Inner c: --A-B-C--\|", "Output: ----1--2--3--4--5----6--7--8--9----A-B-C--\|" | Run |
| A16 | 611-625, 650 | `{ name: 'creation', fn: (user) => this.createUser(user) },`; `user: userData,` | Sample 2 below | Run: the created user reaches the later steps |
| A15 | 685, 693-696 | `// Usage with progress tracking`; `updateProgressBar(stepResult.stepNumber, stepResult.totalSteps);` | `// Usage`; the new `next` in sample 2 | Run: one result comes at the end, without `stepNumber` |
| A10 | 728, 736-757 | `import { exhaustMap, fromEvent } from 'rxjs';`; `this.submitForm().pipe(` | Sample 3 below | Run: today the form is sent twice and `submitting: true` never shows |
| A2 | 808-815 | "Inner c: --10-11-12--\|", "Output: -----1--2--3--4--5----10-11-12--\|", "Source value 'b' is ignored because inner 'a' is still active. 'c' is processed after 'a' completes." | "Inner c: (ignored)" in the grey of inner b, "Output: ----1--2--3--4--5---\|", "'b' and 'c' are both ignored, because inner 'a' is still active. exhaustMap doesn't keep them for later." | Run. Doc: exhaustMap, "ignores every new projected Observable" |
| A11 | 850 | `// Always complete to allow next attempt` | `// Runs when the attempt ends. It doesn't complete anything itself` | Doc: `finalize.ts` |
| A12 | 1032, 1043 | "Can operations run concurrently?"; "Should new ones be ignored when busy?" | The decision tree below the samples | Doc: `exhaustMap` never runs two |
| A6 | 1154-1162 | `startWith({ loading: true }),` | Sample 4 below | Run, as A5 |
| D6 | 1203-1216 | `retryWhen(errors =>` | `retry({ count: 3, delay: (error, retryCount) => timer(Math.pow(2, retryCount) * 1000) })`, with the comments "Retry with increasing delay" and "Give up after 3 tries" above it | Run: the same waits as today. Doc: `retryWhen` is deprecated |
| A13 | 1250-1253 | `// Cleanup on cancellation`, `console.log('Operation cancelled');` | `// Cleanup when it ends: completed, failed or cancelled`, `console.log('Operation ended');` | Run (research): it also prints on normal completion |

**Sample 1**, lines 284 to 296:

```ts
    // Short queries go to switchMap too, so that they stop the old search
    switchMap(query => 
      query.length > 2
        ? this.searchService.search(query).pipe(
            // Add query context
            map(results => ({ query, results, loading: false })),
            
            // Start with loading state
            startWith({ query, results: [], loading: true })
          )
        : of({ query, results: [], loading: false })
    )
```

**Sample 2**, lines 611 to 618. Line 625 becomes `return step.fn();` and line 650 becomes `user,`.

```ts
    let user: User; // set by the second step, used by the later ones
    const steps = [
      { name: 'validation', fn: () => this.validateUser(userData) },
      {
        name: 'creation',
        fn: () => this.createUser(userData).pipe(
          tap(created => { user = created; })
        )
      },
      { name: 'profile', fn: () => this.setupProfile(user) },
      { name: 'permissions', fn: () => this.assignPermissions(user) },
      { name: 'notification', fn: () => this.sendWelcomeEmail(user) },
      { name: 'analytics', fn: () => this.trackUserCreation(user) }
    ];
```

The new `next`, lines 693 to 696:

```ts
  next: (result) => {
    console.log(`Finished ${result.steps.length} steps`);
  },
```

**Sample 3**, the import in line 728 and lines 736 to 757:

```ts
import { catchError, exhaustMap, fromEvent, map, of, startWith } from 'rxjs';
import { ajax } from 'rxjs/ajax';
```

```ts
    ajax.post('/api/form', this.formData).pipe(
      map(response => ({ 
        submitting: false, 
        success: true, 
        data: response.response 
      })),
      
      // Show submission state
      startWith({ submitting: true }),
      
      // Handle errors
      catchError(error => of({ 
        submitting: false, 
        success: false, 
        error: error.message 
      }))
    )
```

**Sample 4**, lines 1154 to 1162:

```ts
      // Transform result
      map(data => ({ 
        loading: false, 
        data, 
        error: null 
      })),
      
      // Start with loading
      startWith({ loading: true, data: null, error: null }),
```

**The decision tree (A12)**, lines 1019 to 1077. The four result cards keep their look. The third row moves to the right, under "No".

| Row | Question | Yes | No |
|---|---|---|---|
| 1 | "Do you need the latest result only?" | switchMap | row 2 |
| 2 | "Should new ones be ignored when busy?" | exhaustMap | row 3 |
| 3 | "Can operations run concurrently?" | mergeMap | concatMap |

### `S/Operators.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| B9 | 219-220 | "mergeMap() / flatMap()", "Map to Observable and flatten" | "mergeMap()", "Map to Observable and flatten. flatMap is its old name" | Doc: `flatMap.ts`, "Renamed to mergeMap" |
| B1 ★ | 258-268 | `import { fromEvent } from 'rxjs';`, `.subscribe(results => console.log(results));` | Sample 5 below | Run: the request with `fetch` runs to the end. It also gives a `Response`, not results |
| B1 ★ | 273-274 | "Search suggestions, typeahead, canceling previous requests" | "Search suggestions, typeahead. The answers of previous requests are ignored. fromFetch also aborts those requests, a plain fetch() doesn't" | Run. Doc: fromFetch |
| B5 | 489 | `// Output: Jane is 30 years old` | `// Output: Jane is 25 years old, Jane is 30 years old` | Run (research) |
| B6 | 563 | `import { tap, map } from 'rxjs/operators';` | `import { tap, map, filter } from 'rxjs/operators';` | Read: the sample uses `filter` |
| B10 | 754 | `import { interval, timer } from 'rxjs';` | `import { interval, of, timer } from 'rxjs';` | Read: the sample uses `of` |
| B7 | 853-863 | "Retry with Backoff", `retryWhen(errors =>` | "Retry with a Delay", `api$.pipe(retry({ count: 3, delay: 1000 }))` | Run: see D1. The delay is constant, so it isn't backoff |
| B8 | 872-873 | `startWith({ loading: true }),`, `map(data => ({ data, loading: false })),` | The same two lines in the other order | Run |

**Sample 5**, lines 258 to 268:

```ts
import { debounceTime, fromEvent, switchMap } from 'rxjs';
import { fromFetch } from 'rxjs/fetch';

const searchInput = document.getElementById('search');

fromEvent(searchInput, 'input').pipe(
  debounceTime(300),
  switchMap(event => 
    fromFetch('/search?q=' + encodeURIComponent(event.target.value), {
      selector: response => response.json()
    })
  )
).subscribe(results => console.log(results));
```

### `S/RealWorldExamples.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| G15 | 131-141 | `import { fromEvent, of, EMPTY } from 'rxjs';` | Sample 6 below | Read: `ajax` and `tap` are missing. `EMPTY` isn't used |
| B2 ★ | 157-161 | `// Filter out empty searches`, `filter(term => term.length >= 2),` | Sample 6 below | Run |
| B3 | 163-167 | `// Handle errors gracefully`, `catchError(error => {` | Sample 6 below | Run: today the search ends for good after one failed request |
| G8 | 185, 335, 635, 959, 971 | `response.data` | `response.response` | As A9 |
| B4 ★ | 224-243 | `// Show loading state`, `).subscribe(() => setIsLoading(true));` | Sample 6 below | Run, see "Changed from the research" |
| X1 ★ | 311-313 | `filter(term => term.length >= 1),`, `catchError(() => of([])),` | Sample 7 below | Run: with this chain, the answer for `rx` also comes 200 ms after the box was cleared |
| G16 | 322-330 | `return combineLatest([search$, keydown$.pipe(startWith(null))]).pipe(` | Sample 7 below | Run: today new results come with the old key again |
| D5 | 477, 494-510, 531-555 | `private reconnectAttempts = 0;`; `retryWhen(errors => this.handleReconnection(errors)),`; `take(this.maxReconnectAttempts),` | Sample 8 below. Line 477 and the method in lines 531 to 555 go | Run: with `take`, the stream completes and the polling in line 587 never starts |
| G17 | 829-840 | `// Debounce input events but not blur`, `debounceTime(300),` | Sample 9 below | Run: today a blur waits 300 ms too |
| G18 | 1264-1266 | "debounceTime(300)", ".pipe(switchMap(...))" | "debounceTime(300),", "switchMap(...)" | Run (research): "debounceTime(...).pipe is not a function" |
| D6 | 1286-1288 | "retryWhen(errors =>", "errors.pipe(delay(...))" | "retry({ count: 3,", "delay: (error, n) => timer(1000 * 2 ** n) })" | Run. Doc: `retryWhen` is deprecated |

**Sample 6.** The import in lines 131 to 141:

```ts
import { Observable, fromEvent, of } from 'rxjs';
import { ajax } from 'rxjs/ajax';
import { 
  debounceTime, 
  distinctUntilChanged, 
  switchMap, 
  catchError,
  map,
  startWith,
  share,
  tap
} from 'rxjs/operators';
```

Lines 157 to 170:

```ts
      // Short terms clear the list and stop the old search
      switchMap(term => term.length < 2
        ? of({ results: [], isLoading: false })
        : this.performSearch(term).pipe(
            map(results => ({ results, isLoading: false })),
            
            // An error ends only this request, not the search box
            catchError(error => {
              console.error('Search error:', error);
              return of({ results: [], isLoading: false });
            }),
            
            startWith({ results: [], isLoading: true })
          )
      ),
      
      // Start with empty results
      startWith({ results: [], isLoading: false }),
```

Lines 224 to 243, in the component:

```ts
    const subscription = search$.subscribe(({ results, isLoading }) => {
      setIsLoading(isLoading);
      if (!isLoading) setResults(results);
    });
    
    return () => subscription.unsubscribe();
```

**Sample 7**, lines 311 to 313, then lines 322 to 330:

```ts
      // An empty box clears the list and stops the old search
      switchMap(term => term.length < 1
        ? of([])
        : this.searchWithHighlighting(term).pipe(catchError(() => of([])))
      ),
```

```ts
    // Combined interaction stream: each event is handled once
    return merge(
      search$.pipe(map(results => ({ results, keyEvent: null }))),
      keydown$.pipe(map(keyEvent => ({ results: null, keyEvent })))
    ).pipe(
      scan((state, { results, keyEvent }) => {
        if (keyEvent) {
          return this.handleKeyboardNavigation(state, keyEvent, state.results);
        }
        return { ...state, results, selectedIndex: -1 };
      }, { results: [], selectedIndex: -1, isOpen: false })
    );
```

**Sample 8**, lines 494 to 510:

```ts
      // Handle reconnection
      retry({
        count: this.maxReconnectAttempts,
        resetOnSuccess: true, // a message sets the count back to 0
        delay: (error, attempt) => {
          console.error('WebSocket error:', error);
          this.connectionStatus$.next('reconnecting');
          
          // Exponential backoff with jitter
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 30000);
          const jitter = Math.random() * 1000;
          return timer(delay + jitter);
        }
      }),
      
      // Share connection among subscribers
      share(),
      
      // Update connection status
      tap({
        next: () => this.connectionStatus$.next('connected'),
        error: () => this.connectionStatus$.next('failed')
      })
    );
```

**Sample 9**, lines 828 to 840:

```ts
      fieldObservables[fieldName] = merge(
        // Input events, debounced
        fromEvent(field, 'input').pipe(debounceTime(300), map(() => field.value)),
        
        // Blur events validate at once
        fromEvent(field, 'blur').pipe(map(() => field.value)),
        
        // Initial value
        of(field.value)
      ).pipe(
        distinctUntilChanged(),
```

### `S/Observables.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| G3 | 284 | `// Completed!` | `// Completed!`, and a new line `// Cleanup!` | Run (research) |
| G4 | 401 | `import { from, defer } from 'rxjs';` | `import { defer, from, of } from 'rxjs';` | Read: the sample uses `of` |
| X3 | 414 | `const lazyUsers$ = defer(() => fetch('/api/users'));` | `const lazyUsers$ = defer(() => fetch('/api/users').then(response => response.json()));` | Doc: Fetch Standard, `fetch()` gives a `Response`. Line 424 prints it as "Users:" |
| G5 | 554-555 | "using share(), publish(), or connect()." | "using share() or connectable()." | Doc: `publish.ts`, deprecated |
| D6 | 732 | `import { catchError, retry, retryWhen, delay, take } from 'rxjs/operators';` | `import { catchError, retry } from 'rxjs/operators';` | Doc: `retryWhen.ts` |
| D1 | 752-759 | `// Advanced retry with backoff`, `retryWhen(errors =>` | `// Retry with a delay`, `retry({ count: 3, delay: 1000 }), // 3 retries, 1 second apart` | Run: with `take(3)`, the stream completes and "Failed permanently" never comes |

### `S/MarbleDiagrams.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| E6 | 98-99 | "X", "Error occurrence" | "#", "Error occurrence" | Doc: marble testing guide, `#` is the error. Line 884 says it too |
| E6 | 197, 653, 655, 686, 723, 756 | "X" at the end of the drawing | "#" | The same |
| E1 | 211 | `// --1--2--3--4--\|` | `// (1234\|)   all at once` | Run |
| E2 | 219 | `// --1--2--3--4--\|` | `// ----0---1---2---(3\|)   one character = 250 ms` | Run: 0 at 1000 ms, 3 and the end at 4000 ms |
| E3 | 227 | `// -----a--------b--------c--\|` | `// -0---1---(2\|)   one character = 500 ms` | Run: 500, 2500, 4500 |
| E4 | 235 | `// --1--2--3--4--5--6--7---` | `// ----0---1---2---3---   one character = 250 ms` | Run |
| E5 | 243-245 | `concatWith(throwError('error'))`, `// --1--2--X` | `concatWith(throwError(() => new Error('failed')))`, `// (12#)` | Run. Doc: `throwError.ts` |
| E7 | 339-342 | "Notifier: -----a-----b-----c--\|", "Output: -----[1,2]--[3,4]--[5,6]\|" | "Notifier: ------a-----b-----c-----", "Output: [1,2] at 6, [3,4] at 12, [5,6] at 18, [] and the end at 20" | Run |
| E8 | 414 | "Output: --1--2--3\|" | "Output: --1--2--(3\|)" | Run |
| E9 | 475-476, 484 | "debounceTime(20ms)", "Output: -------4------6----7---\|"; `debounceTime(300)` | "debounceTime(30ms), one character = 10 ms", "Output: ----------4-----6----7-\|"; `debounceTime(30)` | Run |
| E10 | 551 | "Output: ----[1,2]-[3,2][3,4]-[5,4][5,6]\|" | "Output: [1,2] at 4, [3,2] at 8, [3,4] at 10, [5,4] at 14, [5,6] at 16, end at 17" | Run |
| E11 | 581 | "Output: ----[1,2]--[3,4]--[5,6]\|" | "Output: [1,2] at 4, [3,4] at 10, [5,6] at 16, end at 17" | Run |
| E12 | 612 | "Output: --[a,3]--[b,6]--[c,8]\|" | "Output: [a,1] at 2, [b,4] at 8, [c,7] at 14, end at 17" | Run |
| E13 | 691 | "Output: --1--2--3--error\|" | "Output: --1--2--3--(e\|)   e = 'error'" | Run |
| E15 | 705-706 | `// Error is caught and replaced`, `// Stream continues with fallback` | `// The fallback Observable takes over`, `// The source isn't continued` | Doc: `catchError.ts` |
| E14 | 734 | `retry(2) // Retry up to 2 times` | `retry(1) // Retry once` | Run: the drawing beside it shows `retry(1)` |
| D2 | 749, 760 | "retryWhen() - Conditional Retry"; "retryWhen(errors => errors.pipe(delay(1000)))" | "retry() with a Delay"; "retry({ count: 3, delay: 1000 })" | Doc: `retryWhen.ts` |
| D2 | 772-781 | `retryWhen(errors =>`, `// Exponential backoff possible` | Sample 10 below | Run |
| E16 | 817 | `import { TestScheduler } from 'rxjs/testing';` | The same, and a new line `import { map } from 'rxjs';` | Read: the sample uses `map` |
| E17 | 913-963 | "Coming Soon: Interactive marble diagram editor with drag-and-drop functionality, an operator picker, and real-time visualization of custom streams." | Remove the note and the placeholder. The heading becomes "Try It Yourself". Below it: "Write a stream as marbles, pick an operator and see the stream that it produces." and a link "Open the marble diagram tool" to `/rxjs?section=Visualization%20Tool` | Read: the tool exists |

**Sample 10**, lines 771 to 781:

```ts
source$.pipe(
  retry({
    count: 3,    // Max 3 retries
    delay: 1000  // Wait 1 second
  })
)

// For backoff, give delay a function:
// delay: (error, count) => timer(1000 * 2 ** count)
```

### `S/ErrorHandling.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| G8 | 91, 94, 506, 1048 | `response.data` | `response.response` | As A9. Today line 91 throws "No data received" every time |
| G9 | 109, 111, 261, 384, 435, 1182 | `throwError(` with a value | `throwError(() => …)` around the same value | Doc: `throwError.ts`, deprecated |
| G9 | 1149-1153, 1159-1163, 1169-1172 | `switchMap(() => throwError({` | `switchMap(() => throwError(() => ({ … })))` with the same object | The same |
| G10 | 190-195 | `// Alternative syntax` | Remove the six lines | Doc: `Observable.ts:68`, deprecated |
| E6 | 212, 414, 613 | "X" at the end of the drawing | "#" | As above |
| E13 | 416 | "Output: --1--2--fallback\|" | "Output: --1--2--(f\|)   f = 'fallback'" | Run, the same mistake as in `MarbleDiagrams.tsx:691` |
| D3 | 570-575 | `// Retry with delay between attempts`, `retryWhen(errors => errors.pipe(` | Sample 11 below | Run: today `handleFinalFailure` is never called |
| D4 | 581-588 | `// Immediate retry for specific errors only`, `take(2)` | Sample 11 below | Run: today a 404 gives nothing at all, and the stream hangs |
| D6 | 600 | "retryWhen: Custom retry logic" | "retry({ delay }): Custom retry logic" | Doc: `retryWhen.ts` |
| D6 | 630-647 | `retryWhen(errors => errors.pipe(` | Sample 12 below | Run: the same waits as today |
| D5 | 675-706 | `take(this.failureThreshold)`, `const timeSinceLastFailure = Date.now() - this.lastFailureTime;` | Sample 13 below | Run, see "Changed from the research" |
| G9 | 690 | `return throwError('Circuit breaker is open');` | In sample 13 | Doc: `throwError.ts` |
| D6 | 728-759 | `retryWhen(errors => errors.pipe(` | Sample 14 below | Run |
| D7 | 979-993 | `scan((retryCount, error) => {`, `}, { count: 0, delay: 0 }),` | Sample 15 below | Run (research): an object is compared with a number, so the first retry already waits 60 s |
| D5 | 978-1002 | `retryWhen(errors => errors.pipe(`, `take(10)` | Sample 15 below | Run: now the last error reaches the `catchError` in line 1005 |
| G11 | 1095 | `'    --a--b--c\|'` | `'    --a--b--(c\|)'` | Run: today the test fails |
| G12 | 1109 | `const expected = '    --------#'; // 3 attempts: --# --# --#` | `const expected = '    ------#'; // 3 attempts of 2 frames` | Run: today the test fails |
| G13 | 1120-1130 | `'    --    ----    --------#'; // 1s, 2s, 4s delays` | Sample 16 below | Run: the error comes at 6006 |
| G14 | 1444 | "Don't forget to unsubscribe on errors" | "Don't forget to unsubscribe from streams that never end" | Line 206 of the page: an error unsubscribes by itself |

**Sample 11**, the import in line 557, then lines 570 to 588:

```ts
import { retry, throwError, timer } from 'rxjs';
```

```ts
// Retry with delay between attempts
source$.pipe(
  retry({ count: 3, delay: 1000 }) // Max 3 retries, 1 second apart
).subscribe({
  next: value => handleSuccess(value),
  error: error => handleFinalFailure(error)
});

// Retry server errors only
source$.pipe(
  retry({
    count: 2,
    delay: error => error.status >= 500 ? timer(500) : throwError(() => error)
  })
).subscribe({
  next: handleResult,
  error: handleFinalFailure
});
```

**Sample 12**, lines 630 to 647:

```ts
    retry({
      count: maxRetries, // Give up after max retries
      
      // Calculate delay with exponential backoff + jitter
      delay: (error, retryCount) => {
        const exponentialDelay = baseDelay * Math.pow(2, retryCount - 1);
        const jitter = Math.random() * 1000; // Add randomness
        const totalDelay = exponentialDelay + jitter;
        
        console.log(`Retry ${retryCount} in ${totalDelay}ms`);
        return timer(totalDelay);
      }
    })
```

**Sample 13**, lines 675 to 706:

```ts
  retryWithCircuitBreaker<T>() {
    return (source: Observable<T>) => source.pipe(
      retry({
        delay: () => {
          // After a quiet time, start counting again
          const quietTime = Date.now() - this.lastFailureTime;
          this.failureCount = quietTime > this.recoveryTimeout ? 1 : this.failureCount + 1;
          this.lastFailureTime = Date.now();
          
          // Too many failures: stop retrying
          if (this.failureCount >= this.failureThreshold) {
            return throwError(() => new Error('Circuit breaker is open'));
          }
          
          // Normal retry with exponential backoff
          return timer(Math.min(1000 * Math.pow(2, this.failureCount - 1), 10000));
        }
      })
    );
  }
```

**Sample 14**, lines 728 to 759:

```ts
    retry({
      count: maxRetries,
      delay: (error, retryCount) => {
        // Check if error is retryable
        const isRetryable = retryableErrors.some(retryableError => {
          if (typeof retryableError === 'number') {
            return error.status === retryableError;
          }
          return error.name?.toLowerCase().includes(retryableError) ||
                 error.message?.toLowerCase().includes(retryableError);
        });
        
        if (!isRetryable) {
          return throwError(() => error);
        }
        
        // Calculate delay with exponential backoff and jitter
        const exponentialDelay = Math.min(
          baseDelay * Math.pow(2, retryCount - 1),
          maxDelay
        );
        const jitter = Math.random() * 0.1 * exponentialDelay;
        const totalDelay = exponentialDelay + jitter;
        
        // Call retry callback
        onRetry({ retryCount, error, delay: totalDelay });
        
        return timer(totalDelay);
      }
    })
```

**Sample 15**, lines 978 to 1002:

```ts
      retry({
        count: 10, // Limit total retry attempts
        delay: (error, retryCount) => {
          this.isHealthy = false;
          
          // Progressive recovery: quick, then backoff, then 1 minute
          const wait =
            retryCount <= 2 ? 1000 :
            retryCount <= 5 ? 2000 * Math.pow(2, retryCount - 3) :
            60000;
          
          // Health check before retry
          return timer(wait).pipe(
            switchMap(() => this.performHealthCheck())
          );
        }
      }),
```

**Sample 16**, lines 1119 to 1130:

```ts
      const source$ = cold('--#');
      const expected = '    6006ms #'; // waits 2 s and 4 s, plus 3 x 2 ms
      
      const result$ = source$.pipe(
        retry({
          count: 2,
          delay: (error, retryCount) => timer(1000 * Math.pow(2, retryCount))
        })
      );
```

### The other pages

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| G2 | `S/CoreComponents.tsx`, 216 | `distinctUntilChanged()` | `distinctUntilChanged((a, b) => a.x === b.x && a.y === b.y)` | Run |
| G1 | `S/CoreComponents.tsx`, 265 | "Consumer requests data when needed. Examples: function calls, promises." | "Consumer requests data when needed. Examples: function calls, iterators." | Doc: Observable guide, "Promises are the most common type of Push system" |
| G1 | `S/CoreComponents.tsx`, 271 | "Examples: DOM events, streams." | "Examples: DOM events, promises, streams." | The same |
| G6 | `S/ReactiveManifesto.tsx`, 94-103 | `comments: fetchComments(user.posts[0].id)` | Sample 17 below | Run |
| G7 | `S/Introduction.tsx`, 27 | `'7M+'` | `'100M+'` | Doc: npm counted 135,220,145 downloads for 21 to 27 December 2026 (research) |
| V2 | `S/VisualizationTool.tsx`, 58 | "Time passing (10ms each)" | "Time passing (10 ms each in this tool)" | Doc: in RxJS's tests, one character is 1 ms |
| V1 | `S/VisualizationTool.tsx`, 75 | "This stream emits values 'a', 'b', 'c' with 20ms gaps, then completes." | "This stream emits a at 20 ms, b at 50 ms and c at 80 ms. It completes at 110 ms. A value takes one step too." | Read: `parseMarbleString` in the tool |
| V2 | `S/VisualizationTool.tsx`, 244 | "10ms time unit" | "10 ms in this tool" | As above |

**Sample 17**, `S/ReactiveManifesto.tsx`, lines 94 to 103:

```ts
const userWithData$ = fetchUser(id).pipe(
  switchMap(user => 
    fetchPosts(user.id).pipe(map(posts => ({ user, posts })))
  ),
  switchMap(({ user, posts }) => 
    fetchComments(posts[0].id).pipe(map(comments => ({ user, posts, comments })))
  ),
  catchError(handleError)
);
```

### Class names built at runtime (G19)

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| G19 | `S/Operators.tsx`, 126 | `` `border-${category.color}-500 text-${category.color}-600` `` | `ACTIVE_TAB[category.color]` | AGENTS.md |
| G19 | `S/AdvancedOperators.tsx`, 164 | `` `border-${operator.color}-500 text-${operator.color}-600` `` | `ACTIVE_TAB[operator.color]` | The same |
| G19 | `S/ErrorHandling.tsx`, 143 | `` `border-${strategy.color}-500 text-${strategy.color}-600` `` | `ACTIVE_TAB[strategy.color]` | The same |
| G19 | `S/RealWorldExamples.tsx`, 100 | `` `border-${example.color}-500 text-${example.color}-600` `` | `ACTIVE_TAB[example.color]` | The same |
| G19 | `S/Subjects.tsx`, 146 | `` `border-${type.color}-500 text-${type.color}-600` `` | `ACTIVE_TAB[type.color]` | The same |
| G19 | `V/SubjectTypes2D.tsx`, 297 | `` `bg-${getSubjectTypeColor(type).slice(1)} border-${getSubjectTypeColor(type).slice(1)} text-white` `` | `'text-white'` | Read: the names come from hex values and match no class. The `style` below already sets both colours |

One new file, `src/features/rxjs/utils/activeTab.ts`:

```ts
/** Written out whole: Tailwind cannot see built class names. */
export const ACTIVE_TAB = {
  blue: 'border-blue-500 text-blue-600',
  green: 'border-green-500 text-green-600',
  purple: 'border-purple-500 text-purple-600',
  indigo: 'border-indigo-500 text-indigo-600',
  orange: 'border-orange-500 text-orange-600',
  red: 'border-red-500 text-red-600',
} as const;
```

The lists of tabs need `as const` for their colours. All twelve names are also written out in other files, so the colours should show today, but only by luck. The pages weren't opened to confirm it.

### Imports that are missing (X2)

A8, B6, B10, E16, G4 and G15 correct six samples whose import line misses something. A script (`imports.cjs`) that compares each sample with its import line found the same mistake in seven more. Source for all: Read.

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| X2 | `S/AdvancedOperators.tsx`, 335 | `import { mergeMap, fromEvent } from 'rxjs';` | `import { from, fromEvent, map, mergeMap, switchMap } from 'rxjs';` and `import { ajax } from 'rxjs/ajax';` | Read |
| X2 | `S/AdvancedOperators.tsx`, 526 | `import { concatMap, fromEvent } from 'rxjs';` | `import { Subject, catchError, concatMap, of, tap } from 'rxjs';` | Read |
| X2 | `S/ErrorHandling.tsx`, 353 | `import { catchError, of, EMPTY } from 'rxjs';` | `import { catchError, of, throwError, EMPTY } from 'rxjs';` and `import { ajax } from 'rxjs/ajax';` | Read |
| X2 | `S/ErrorHandling.tsx`, 1080-1081 | `import { TestScheduler } from 'rxjs/testing';`, `import { cold, hot } from 'jasmine-marbles';` | `import { catchError, of, retry, timer } from 'rxjs';`, `import { TestScheduler } from 'rxjs/testing';` | Read: `cold` comes from `run()`, and `hot` isn't used |
| X2 | `S/Observables.tsx`, 624 | `import { Subscription } from 'rxjs';` | `import { Subject, Subscription, takeUntil } from 'rxjs';` | Read |
| X2 | `S/Operators.tsx`, 722 | `import { defaultIfEmpty } from 'rxjs/operators';` | `import { defaultIfEmpty, map } from 'rxjs/operators';` | Read |
| X2 | `S/RealWorldExamples.tsx`, 472 | `import { webSocket, WebSocketSubject } from 'rxjs/webSocket';` | The same, with these two lines above it: `import { BehaviorSubject, Observable, Subject, catchError, defer, filter, interval, map, retry, share, switchMap, takeUntil, tap, timer } from 'rxjs';` and `import { ajax } from 'rxjs/ajax';` | Read |

### The sidebar (G20)

"Advanced Concepts" and "Real-World Applications" lead to `?section=` values that `RxJSPage.tsx` doesn't know, so both open the Introduction.

**How the other modules do it.** The sidebar has 12 entries with sub-entries. The other ten are pages themselves: their label is a section that the page knows. JavaScript's "Memory Management" with "Memory Leaks" below it is an example. AGENTS.md asks for the same: labels and section keys must be equal.

**The fix:** each of the two groups is headed by its first page.

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| G20 | `src/components/Sidebar.tsx`, 186-194 | `label: 'Advanced Concepts',`, `path: '/rxjs?section=Advanced%20Concepts',` | `label: 'Advanced Operators'`, `path: '/rxjs?section=Advanced%20Operators'`, with the sub-entries Marble Diagrams and Error Handling | Read |
| G20 | `src/components/Sidebar.tsx`, 195-202 | `label: 'Real-World Applications',`, `path: '/rxjs?section=Real-World%20Applications',` | `label: 'Real-World Examples'`, `path: '/rxjs?section=Real-World%20Examples'`, with the sub-entry Visualization Tool | Read |
| G20 | `src/shared/constants/moduleNavigation.ts`, 222-230 | `label: 'Advanced Concepts',`, `path: '/rxjs?section=Advanced%20Concepts',` | The same as in the sidebar | Read |
| G20 | `src/shared/constants/moduleNavigation.ts`, 231-238 | `label: 'Real-World Applications',`, `path: '/rxjs?section=Real-World%20Applications',` | The same as in the sidebar | Read |

- **Why not only change the two paths?** That is shorter, but "Advanced Concepts" would stay a label without a section, and two entries would lead to the same page.
- **Why not add two pages?** They would need content that nobody has asked for.
- **It agrees with H2.** After the fix, `Real-World Applications` is no longer a label of this module. So the 22 quiz references must change in the same pull request. No question refers to `Advanced Concepts`.
- An old link with one of the two values still opens the Introduction, as today.

### The quiz, `quiz-banks/rxjs.quiz.json`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| H4 | q05: 119, 126 | "Attach retryWhen so disconnects resubscribe with backoff" | "Attach retry with a growing delay so disconnects resubscribe with backoff" | Doc: `retryWhen.ts`, deprecated |
| H4 | q05 and q18: 135, 494 | the tag `retryWhen` | the tag `retry` | The same |
| H1 ★ | q15: 399 | "A profile form should wait for typing to pause, ignore invalid states, skip resubmitting equivalent payloads, send only the newest valid save, and surface a fallback result when a save fails." | "A sign-up form checks whether a username is free. It should wait for typing to pause, ignore invalid names, skip a name that was just checked, check only the newest valid name, and show a fallback result when a check fails." | Run: a save that is unsubscribed may already be stored. RFC 9110, 9.2.2. `q09` asks for `concatMap` for saves |
| H1 ★ | q15: 403, 410 | "filter for valid form states" | "filter for valid names" | The same |
| H1 ★ | q15: 404, 411 | "distinctUntilChanged with a payload comparator" | "distinctUntilChanged to skip a name that was just checked" | The same |
| H1 ★ | q15: 405, 412 | "switchMap to a save request for the newest payload" | "switchMap to a check request for the newest name" | The same |
| H1 ★ | q15: 415 | "First reduce noise, then gate by validity, then suppress semantically identical payloads. After that, switch to the newest request and catch request-level failures inside the switched save chain." | "First reduce noise, then let only valid names through, then skip a repeated name. After that, switch to the newest check and catch its errors inside that chain. An invalid name never reaches switchMap, so it doesn't stop a check that is already running." | Run |
| H4 | q18: 478 | "You are designing retryWhen with exponential backoff and a clear stop condition so the UI can surface a terminal error after reasonable retries." | "You are designing retry with a delay function for exponential backoff and a clear stop condition, so the UI can show a final error after a reasonable number of retries." | Doc: `retryWhen.ts` |
| H4 | q18: 481 | "retryWhen can derive delay timing from the error stream, for example by pairing errors with attempt counts" | "The delay function gets the error and the number of the retry, so it can wait longer each time" | Run |
| H4 | q18: 483 | "retryWhen automatically preserves request idempotency, so repeated POST side effects are always safe" | "retry automatically preserves request idempotency, so repeated POST side effects are always safe" | The answer stays wrong |
| H4 | q18: 484 | "When retries are exhausted, rethrowing or returning throwError from the notifier path lets downstream error handling run" | "When the count is used up, or the delay function returns throwError, the error goes on to the error handling after retry" | Run |
| H4 | q18: 485 | "Putting shareReplay before retryWhen guarantees each subscriber gets an independent retry budget" | "Putting shareReplay before retry guarantees each subscriber gets an independent retry budget" | The answer stays wrong |
| H4 | q18: 492 | "retryWhen is flexible enough to implement backoff from the error notifier stream, but retry safety still depends on the side effect being retried. A stop condition is essential, and exhausted retries should re-signal failure so downstream logic can react." | "With a delay function, retry can wait longer after each error, but retry safety still depends on the side effect being retried. A stop condition is essential. When the retries are used up, retry passes the last error on, so later error handling can react." | Run |
| H3 | q31: 850 | "Quiz" | Remove the reference | Read: it leads back to the quiz |
| H2 | 31, 61, 84, 108, 141, 202, 232, 256, 302, 333, 357, 425, 449, 501, 525, 549, 584, 660, 685, 709, 758, 825 | "Real-World Applications" | "Real-World Examples" | G20 |

All ids, types, orders and correct answers stay. q05, q15 and q18 keep their correct positions. The first lines of q05 and q15 stand twice, in `items` and in `correctAnswer`, and both must change together.

### The research report

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| I3 | 73 | "extracts a single property from each object in the stream.5" | The same, and: "It is deprecated. Use map() instead." | Doc: `pluck.ts` |
| I2 ★ | 100 | "as soon as a new value arrives from the source stream.11" | "as soon as a new value reaches switchMap.11 A value that an earlier filter() stops doesn't count." | Run |
| I1 ★ | 139 | "switchMap() automatically cancels the old request and starts a new one" | "switchMap() unsubscribes from the old search and starts a new one. With ajax() or fromFetch(), this also aborts the request. A plain fetch() runs to its end, and only its result is ignored" | Run. Doc: fromFetch |
| I4 | 172 | "RxViz, despite its name, is a performance marketing company that leverages fast, modular JavaScript builds, but it is not a tool for visualizing RxJS streams.34 This clarification is crucial to avoid confusion when a learner is searching for visualization tools." | "RxViz is an open-source animated playground for Rx Observables (rx-viz.vercel.app). The address rxviz.com belongs to a marketing company today.34" | Doc (research): github.com/moroshko/rxviz and the title of rxviz.com |
| I5 | 213 | The row "Completion", broken by a pipe that isn't escaped | `\| **Completion** \| ‘\\|‘ \| Represents the stream completing. \|` | Read |
| I5 | 214 | The row "Error" with `\text{\#}` and "or ‘x‘" | `\| **Error** \| ‘#‘ \| Represents an error terminating the stream. \|` | Read, and E6 |

**Text the report needs**, new, after line 102:

> * **exhaustMap**: The operator that ignores. While an inner Observable is active, exhaustMap ignores every new value from the source. It doesn't keep them for later ([exhaustMap](https://rxjs.dev/api/operators/exhaustMap)). It fits a login button that is pressed twice.
>
> **What switchMap does, in order.** When a value reaches switchMap, three things happen in one synchronous call, at the same time ([switchMap.ts](https://github.com/ReactiveX/rxjs/blob/7.8.2/src/internal/operators/switchMap.ts)):
>
> 1. It unsubscribes from the previous inner Observable, if one is still active.
> 2. It calls the function with the new value.
> 3. It subscribes to the Observable that the function returns.
>
> **When the output completes.** The output completes only when the source has completed and no inner Observable is active. An inner Observable that completes doesn't complete the output.
>
> **filter hides a value from everything after it.** If the function returns false, filter calls nothing further ([filter.ts](https://github.com/ReactiveX/rxjs/blob/7.8.2/src/internal/operators/filter.ts)). There is no error and no empty value. So in `filter(…), switchMap(…)`, a value that filter stops doesn't unsubscribe the running search. To clear a list when the box is empty, let the short text through and return `of([])` for it inside switchMap.
>
> **switchMap and writes.** Unsubscribing stops the waiting for an answer, not the work that a server has already done. A request whose connection was closed may have succeeded ([RFC 9110, 9.2.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2)). So don't use switchMap for saving. concatMap sends one save after the other, in order.

### Changed from the research

The research has the right idea in all 81 cases. I changed the text or the place in these:

| Id | What I changed | Why |
|---|---|---|
| A1, A2, A3 | Also the lines "Inner c" (248, 433, 589) | The outputs use one character per value, so the inner lines must too |
| A16 | The created user is kept in a variable | The smallest change that lets the later steps use it |
| B4 | The loading state comes from the search itself | A separate stream stays on "loading" when a term is changed and changed back within 300 ms, because `distinctUntilChanged` drops it (Run) |
| D5 | The reason for `ErrorHandling.tsx`, line 703 | There, `take` isn't the problem. The breaker never recovers, because the time of the last failure is set just before it is read. After 100 s, one error opened it again at once (Run). Sample 13 repairs that |
| D6 | All 13 uses in samples are gone, not only the broken ones | The quiz teaches `retry` after H4, and the pages should show the same |
| E2, E4 | Four dashes before the first value | With three, the first gap would be shorter than the others |
| E7, E9 | The notifier comes one step later, and the pause is 30 ms | Before, two events fell on the same moment. Which runs first isn't a rule of the operators |
| G6 | Two `switchMap` in a row, not one inside the other | The card praises code without nesting |
| G13 | Also `retryWhen` in the test | D6 |
| G19 | The two class names in `SubjectTypes2D` go | They never worked |
| I2 | Line 100, not 101 | Line 101 is about `mergeMap` |

I agree with the other corrections as they are.

### Looked at and left alone

- **"Cancel previous"** as a short name for `switchMap`: `S/Operators.tsx` 252, `S/AdvancedOperators.tsx` 135, 184, 252 and 1025, `S/Introduction.tsx` 113, `S/ReactiveManifesto.tsx` 314, and `S/RealWorldExamples.tsx` 160 and 273. "Cancel" means "unsubscribe" there, or the sample uses `ajax`, which does abort.
- **The common pattern** in `S/Operators.tsx`, lines 844 to 848. It has no `filter`, so clearing the box stops the old search.
- **"2010, First introduced as Rx.NET"** (`S/Introduction.tsx`, 28) and "Handle fast producers and slow consumers gracefully" (227). No primary source was found, for or against them.
- **C1 to C7**, the faults of `V/Operators2D.tsx`. The story deletes the file.

## Code

```js
const { Subject, timer, map, filter, switchMap, tap } = require('rxjs');

function search(term) {
  console.log('search', term);
  return timer(300).pipe(
    map(() => `answer for ${term}`),
    tap({ unsubscribe: () => console.log('stopped', term) }),
  );
}
const typed = new Subject();
typed.pipe(
  map((text) => text.toLowerCase()),
  filter((text) => text.length >= 2),
  switchMap((term) => search(term)),
).subscribe((answer) => console.log(answer));

setTimeout(() => typed.next('R'), 100);
setTimeout(() => typed.next('RX'), 200);
setTimeout(() => typed.next('RXJS'), 400);
setTimeout(() => typed.next(''), 600);
```

20 lines. Prints `search rx`, `stopped rx`, `search rxjs`, `answer for rxjs`.

### Checked on 2026-12-29

RxJS 7.8.2, Node v26.12.1, Windows 11, one machine. The scripts are in the session's scratchpad, in `r283/verify/` and `r283/spec/`.

| Check | Result |
|---|---|
| This program, unchanged, with real timers (`check.mjs`) | The same four lines in 10 of 10 runs |
| A copy that records each step, in RxJS's virtual time (`check.mjs`) | 500 of 500 identical. Each of the 11 snapshots below equals the record at its moment |
| The corrected lines below the story, with real timers (`check.mjs`) | `[]`, `search rx`, `stopped rx`, `search rxjs`, `stopped rxjs`, `[]` in 10 of 10 runs |
| The new samples of the corrections (`samples.cjs`) | All pass |

**What the runs don't show.** There is no browser, no input field and no network. `typed.next(…)` stands for typing. With real timers, each event comes some milliseconds late. The times in the story are those of virtual time, and they are also the numbers in the code.

**What `line` means.** It is the line that runs or has just run. Three beats have a short text under the code:

| Beat | Line | Text under the code |
|---|---|---|
| 7 | 14 | "Line 14 unsubscribes. The function in line 7 then prints the stop." |
| 10 | 15 | "Line 6 makes the answer, and line 15 prints it." |
| 11 | 14 | "No code is running. Line 14 is marked because the rule is about it." |

## The model

### What is simplified

- **The search is a timer of 300 ms.** Nothing is searched, and no request is sent. The intro above the story says so.
- **The text is set by timers.** Nobody types letter by letter, and there is no `debounceTime`. With it, fewer searches start, but the trap stays: a search that is already running still answers after the box is cleared (Run, research).
- **`typed` is a `Subject`**, not the event of an input field.
- **`answer for rxjs` stands twice**, at the end of the search and on the output line. It is one value that `switchMap` passes on at the same moment.
- **Subscribing** isn't drawn. The search line begins when `switchMap` subscribes.
- **The search is complete** at the moment of its answer. The line ends with the box, without a sign of its own.
- **The program ends** after 700 ms, because no timer is left. The output never completes. The drawing shows `open`.

### Types

The shared `Snapshot` has a stack and a heap and no time, so the story has its own types, in `src/features/rxjs/utils/theBoxIsEmptyStory.ts`. **`src/shared/snapshot` doesn't change.**

```ts
export type ShotId = 'overview' | 'chain' | 'searches';
/** The lines of the drawing, from top to bottom. */
export const LINES = ['typed', 'mapped', 'filtered', 'search-rx', 'search-rxjs', 'output'] as const;
export type LineId = (typeof LINES)[number];

/** A text on a line. Its cell is its line and its time, so it never moves. */
export interface TimedValue {
  id: string;
  line: 'typed' | 'mapped' | 'filtered' | 'output';
  at: number;
  text: string;
}
/** A text that `filter` didn't pass on. */
export interface FilteredOut {
  id: string;
  at: number;
  text: string;
}
export interface Search {
  id: 'search-rx' | 'search-rxjs';
  term: string;
  startedAt: number;
  dueAt: number;
  /** Absent while the search runs. */
  end?: { at: number; reason: 'answered' | 'stopped' };
}
export interface StoryBeat {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  focus: string[];
  /** The time of the beat, in ms. */
  now: number;
  values: TimedValue[];
  filteredOut: FilteredOut[];
  searches: Search[];
  /** What this beat adds to the console. */
  prints: string[];
}
```

- **Ids** are the line and the time: `typed-100`, `mapped-100`, `filtered-200`, `output-700`. A filtered text is `stop-100` or `stop-600`. `focus` holds these ids, the ids of the searches, and `output` for the output line itself.
- **Not stored, but derived:** the text in the search box, the reason at `filter`, which searches run, and the console.

### Files

| File | What happens |
|---|---|
| `src/features/rxjs/utils/theBoxIsEmptyStory.ts` and its test | New: the beat model |
| `V/theBoxIsEmptyGeometry.ts` and its test | New: the positions and the colours |
| `V/TheBoxIsEmpty2D.tsx` | New: the view |
| `S/TheBoxIsEmptyStory.tsx` and its test | New: the section shell |
| `S/Operators.tsx` and a new test | Changed, see "What changes on the page" |
| `V/Operators2D.tsx` | Deleted |
| `src/shared/components/viz/StoryControls.tsx` | `'purple'` is added to `Accent` |
| `quiz-banks/rxjs.quiz.json` | q32 and q33 |

Reused as they are: `StoryCodePanel`, `StoryCaption`, `StoryConsole`, `StoryControls`, `useStoryPlayback`, `useStoryViewer`, `usePhoneScreen`, `useReducedMotion`, `storyLayout.ts`. The Playground isn't touched.

**The console is needed.** `tap({ unsubscribe })` proves the stop only if the learner sees the line `stopped rx`. The drawing says "stopped", and the console shows that the program says it too.

**The accent.** #354 adds the prop `accent` to `StoryControls` with `'indigo' | 'orange'`. This story adds one entry, written out whole:

```ts
purple: {
  primary: 'bg-purple-600 text-white hover:bg-purple-700',
  current: 'bg-purple-600',
  done: 'bg-purple-300',
},
```

White on `purple-600` has a contrast of 5.4:1.

### Order of the pull requests

| Pull request or ticket | Shares with this story | Order |
|---|---|---|
| The RxJS corrections | `S/Operators.tsx`, the quiz bank | First |
| #354 (`refactor/scenario-shell`, open) | `StoryCaption.tsx`, and `accent` in `StoryControls.tsx` | Before this story. Otherwise the story adds the same `StoryCaption.tsx`, and it can't add `purple` without copying the change |
| #278 and #279 (both branches exist, neither is merged) | `src/shared/components/viz/StoryConsole.tsx`, the same file in both, and a copy of `StoryCaption.tsx` | After whichever is merged first. If this story comes first, it adds the same file |
| #268, #273, #274 | No file of this story. The Operators page doesn't use `SectionLayout` | Any order |

No other remote branch of an open pull request changes an RxJS page, `Sidebar.tsx` or `moduleNavigation.ts`.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | everything | 1, 9, 11 |
| chain | typed, after map, after filter | 2, 3, 4, 6 |
| searches | after filter, both searches, the output | 5, 7, 8, 10 |

The story is 2D only and always shows the whole drawing, so the shot changes nothing on screen. `focus` sets the emphasis. The field stays because the beat model requires it.

## Beats

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) | Prints |
|---|---|---|---|---|---|---|---|
| 1 | subscribed | 15 | overview | `output` | Nothing is typed, nothing is searched | Line 15 subscribes to the chain. From now on, each text that comes into `typed` goes to `map`, then to `filter`, then to `switchMap`. Nothing has been typed yet. So the lines are empty, and no search exists. |  |
| 2 | first-letter | 12 | chain | `typed-100`, `mapped-100` | map passes its result on at once | After 100 ms, the text in the box is `R`. `map` turns it into `r`. Both boxes stand at 100 ms, because `map` waits for nothing. It gets a text and passes the result on in the same moment. |  |
| 3 | too-short | 13 | chain | `stop-100` | filter stops the short text | `filter` passes a text on only if it has at least 2 characters. `r` has 1, so `filter` stops it. Nothing goes further, not even a notice. `switchMap` never learns that there was a text, and no search starts. |  |
| 4 | rx-passes | 13 | chain | `typed-200`, `mapped-200`, `filtered-200` | The second text passes | At 200 ms, the text in the box is `RX`. `map` makes it `rx`. It has 2 characters, so `filter` passes it on unchanged. For the first time, a text reaches `switchMap`. |  |
| 5 | rx-search-starts | 5 | searches | `search-rx` | switchMap starts a search | `switchMap` calls `search` with `rx` and subscribes to the result. This starts the search, still at 200 ms. Here, a search is only a timer of 300 ms. So its answer is due at 500 ms. The dashes show the time that is left. | `search rx` |
| 6 | rxjs-passes | 13 | chain | `typed-400`, `mapped-400`, `filtered-400` | A new text while rx still runs | At 400 ms, the text in the box is `RXJS`. `map` makes it `rxjs`, and `filter` passes it on. The search for `rx` is still running. Its answer is due in 100 ms. What does `switchMap` do with the old search? |  |
| 7 | old-search-stops | 14 | searches | `filtered-400`, `search-rx` | First, switchMap stops the old search | A new text has reached `switchMap`. Before anything else, it unsubscribes from the search for `rx`. That clears the timer, and the program prints `stopped rx`. No answer for `rx` will come. It was the next text that stopped this search, not an answer. | `stopped rx` |
| 8 | rxjs-search-starts | 5 | searches | `search-rxjs` | Then it starts the new search | Only now does `switchMap` call `search` with `rxjs`. This is still the same moment, 400 ms. The answer is due at 700 ms. Because the old search is stopped first, never more than one search runs. | `search rxjs` |
| 9 | box-cleared | 13 | overview | `typed-600`, `stop-600`, `search-rxjs` | The box is cleared, the search runs on | At 600 ms, the box is cleared. The new text is empty: `''`. It has 0 characters, so `filter` stops it. `switchMap` hears nothing, so it stops nothing. The search for `rxjs` keeps running, although the box is empty now. |  |
| 10 | answer-arrives | 15 | searches | `search-rxjs`, `output-700` | An answer comes, the box is empty | At 700 ms, the search for `rxjs` is done. `switchMap` passes its answer on, and line 15 prints `answer for rxjs`. The box has been empty for 100 ms. On a real page, results would now stand under an empty search box. | `answer for rxjs` |
| 11 | the-rule | 14 | overview | `stop-600`, `output` | Only a text that arrives stops it | `switchMap` stops the old search only when a new text reaches it. The empty text never did, because `filter` stopped it. The output stays open. No search runs any more, but `typed` hasn't completed, so another text could still come. |  |

11 beats. The chain is beats 1 to 4, the two searches are 5 to 8, and the cleared box is 9 to 11.

### Full snapshots

Times are in ms. "–" means that the line is empty.

| # | Now | Typed | After map | After filter | Search for rx | Search for rxjs | Output | Console so far |
|---|---|---|---|---|---|---|---|---|
| 1 | 0 | – | – | – | – | – | – | nothing |
| 2 | 100 | 100 `'R'` | 100 `'r'` | – | – | – | – | nothing |
| 3 | 100 | 100 `'R'` | 100 `'r'` | 100 stopped, 1 character | – | – | – | nothing |
| 4 | 200 | 100 `'R'`, 200 `'RX'` | 100 `'r'`, 200 `'rx'` | 100 stopped, 1 character; 200 `'rx'` | – | – | – | nothing |
| 5 | 200 | 100 `'R'`, 200 `'RX'` | 100 `'r'`, 200 `'rx'` | 100 stopped, 1 character; 200 `'rx'` | from 200, due 500 | – | – | search rx |
| 6 | 400 | 100 `'R'`, 200 `'RX'`, 400 `'RXJS'` | 100 `'r'`, 200 `'rx'`, 400 `'rxjs'` | 100 stopped, 1 character; 200 `'rx'`, 400 `'rxjs'` | from 200, due 500 | – | – | search rx |
| 7 | 400 | 100 `'R'`, 200 `'RX'`, 400 `'RXJS'` | 100 `'r'`, 200 `'rx'`, 400 `'rxjs'` | 100 stopped, 1 character; 200 `'rx'`, 400 `'rxjs'` | from 200, stopped 400 | – | – | search rx, stopped rx |
| 8 | 400 | 100 `'R'`, 200 `'RX'`, 400 `'RXJS'` | 100 `'r'`, 200 `'rx'`, 400 `'rxjs'` | 100 stopped, 1 character; 200 `'rx'`, 400 `'rxjs'` | from 200, stopped 400 | from 400, due 700 | – | search rx, stopped rx, search rxjs |
| 9 | 600 | 100 `'R'`, 200 `'RX'`, 400 `'RXJS'`, 600 `''` | 100 `'r'`, 200 `'rx'`, 400 `'rxjs'`, 600 `''` | 100 stopped, 1 character; 200 `'rx'`, 400 `'rxjs'`; 600 stopped, 0 characters | from 200, stopped 400 | from 400, due 700 | – | search rx, stopped rx, search rxjs |
| 10 | 700 | 100 `'R'`, 200 `'RX'`, 400 `'RXJS'`, 600 `''` | 100 `'r'`, 200 `'rx'`, 400 `'rxjs'`, 600 `''` | 100 stopped, 1 character; 200 `'rx'`, 400 `'rxjs'`; 600 stopped, 0 characters | from 200, stopped 400 | from 400, answered 700 | 700 `'answer for rxjs'` | search rx, stopped rx, search rxjs, answer for rxjs |
| 11 | 700 | 100 `'R'`, 200 `'RX'`, 400 `'RXJS'`, 600 `''` | 100 `'r'`, 200 `'rx'`, 400 `'rxjs'`, 600 `''` | 100 stopped, 1 character; 200 `'rx'`, 400 `'rxjs'`; 600 stopped, 0 characters | from 200, stopped 400 | from 400, answered 700 | 700 `'answer for rxjs'` | search rx, stopped rx, search rxjs, answer for rxjs |

- A stopped search keeps its `dueAt` in the data. The drawing no longer shows it.
- Beats 10 and 11 have the same entities. Only the focus, the line and the caption change.
- Several beats share a moment: 2 and 3, 4 and 5, 6 to 8, and 10 and 11. They show steps that follow each other within one synchronous call, at the same time. For 10 and 11, it is a second look.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#7 `old-search-stops`** | "The old search ends when its answer comes", or "both searches run for a while" | On beat 7, `search-rx` has ended at 400 with the reason `stopped`, before its `dueAt` of 500, and `runningSearches(beat)` is empty. `search-rxjs` exists only from beat 8 |
| **#9 `box-cleared`** | "Every new text stops the old search" | `boxText(beat)` is `''`, but `lastReached(beat)` is still `rxjs` from 400, and `runningSearches(beat)` is `search-rxjs` |

Beat 10 shows the consequence: `boxText(beat)` is `''`, and the output has `answer for rxjs`.

Helpers, all pure:

- `boxText(beat)`: the text of the last value on the line `typed`, or `''`.
- `lastReached(beat)`: the last value on the line `filtered`. This is what `switchMap` has heard.
- `runningSearches(beat)`: the searches without an `end`.
- `stopReason(text)`: "1 character, stopped" or "0 characters, stopped".
- `sameMoment(beat, at)`: everything that stands at this time, from top to bottom, for the thin vertical lines.
- `consoleAt(index)`: the lines printed so far, and how many of them are new. `lineNote(beat)`: the text under the code. `isFocused(beat, key)`.

## What the beat model's tests must prove

RxJS isn't installed in the project, and this spec proposes no new dependency. So the beats are authored data.

**What the tests can't prove:** that RxJS behaves like this. The evidence for that is the runs under "Checked on 2026-12-29". Whoever changes the code or a time must run the program again.

**What they can prove without RxJS:** that the data agrees with itself and with the text of the code. Besides the usual checks (11 beats, unique ids, valid lines, existing focus keys, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **The inputs come from the code.** The test reads the times and texts of the four `setTimeout` lines in `STORY_CODE`. They equal the line `typed` on beat 11.
3. **`map` and `filter` follow the code.** Each value on `mapped` is the lower-case text of the value on `typed` at the same time. A text is on `filtered` exactly when it has at least 2 characters, the number in line 13. Otherwise it is in `filteredOut`. On a beat where the step hasn't happened yet, it is in neither.
4. **300 ms.** For each search, `dueAt` minus `startedAt` is the number in line 5.
5. **A search starts only from a value that reached `switchMap`**: at the same time, with the same text.
6. **At most one search runs** on any beat.
7. **A stop has a cause.** Each `stopped` end is at the time of a later value on `filtered`. Each `answered` end is at `dueAt`, and the output has the answer at the same time.
8. **Only the past.** No value, no start and no end is later than `now`. Time never goes backwards. What stands on a beat is still there on the next one, at the same place.
9. **The console** equals the four printed lines, in order. `search`, `stopped` and `answer` lines match the searches that start and end on the same beat.
10. **`lineNote`** has a text on beats 7, 10 and 11, and none on the others.

## The 2D view on desktop and on a phone

One upright list of six lines, with the time axis above. The phone has the name of each line above it, and the desktop has it on the left.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 348 | 410 × 388 |
| x of 0 ms, and units for 100 ms | 116, 57.2 | 28, 44.5 |
| x of 700 ms | 516.4 | 339.5 |
| Axis: y of "now", y of the numbers | 14, 30 | 14, 30 |
| y of typed, after map, after filter | 72, 108, 144 | 70, 114, 158 |
| y of the reason at `filter`, two rows | 171, 185 | 185, 199 |
| y of search for rx, search for rxjs, output | 218, 268, 318 | 236, 286, 336 |
| Names of the lines | x 6, beside the line | x 4, 18 above the line |
| Right edge for "search box" and "open" | 584 | 406 |
| Box height, and its width | 24, text + 10 | 24, text + 10 |

What is drawn:

- **All text is 12 units.** Values are in the code font, the rest in the page's font.
- **The axis** has the numbers 0 to 700 in steps of 100, and `ms`. The word `now` stands above the current time, and a pale band runs down from it, behind everything.
- **A value** is a box with the text in quotes, centred on its time. On every line, the lines and boxes end at `now`. A line has no stroke for the future.
- **Same moment:** a thin vertical line joins a value with its result on the next lines. It runs from the edge of one box to the edge of the next.
- **Stopped at `filter`:** a small cross on the line, and below it the reason in two rows: `1 character,` and `stopped`. In one row, the reason at 100 ms would cross the thin line at 200 ms.
- **A search** starts with a dot. While it runs, a solid stroke goes to `now` and dashes go to its due time, with `due at 500 ms` above.
- **A stopped search** is cut off by an upright bar, and `stopped` stands behind it. The dashes and the due time are gone.
- **A finished search** ends with a box, `'answer for rxjs'`.
- **The output line** has the word `open` at its right end on every beat.
- **The search box:** `search box: 'RXJS'` stands at the top right, above the line `typed`, with the text that is in the box now. This isn't in the approved outline. It lets the learner see on beat 10 that the box is empty while the answer comes.

**Colours**, on the white viewer. They are constants in the geometry file. The shared palette has no roles for a value in time or a search.

| Role | Colours | Contrast |
|---|---|---|
| Value: text on fill, outline | `#0f172a` on `#f1f5f9`, `#475569` | 16.3, 7.6 |
| Search for rx: text on fill, line | `#1e3a8a` on `#dbeafe`, `#1d4ed8` | 8.5, 6.7 |
| Search for rxjs and its answer: text on fill, line | `#581c87` on `#f3e8ff`, `#7e22ce` | 9.2, 7.0 |
| Stopped: cross, bar, words | `#be123c` | 6.3 |
| Names, numbers, due time, `open` | `#475569` | 7.6 |
| `now` | `#92400e`, band `#fef3c7` | 7.1 |
| Focus: outline of 2 units | `#b45309`, as in the shared palette | 5.0 |

On the pale band, every one of these colours still has at least 4.5:1. **No state depends on colour alone:** stopped has a cross or a bar and a word, running has dashes and a due time, finished has a box, and focus has a thicker outline.

**Motion.** New boxes, crosses and words fade in, in place. The band moves to the new time, and the line of a running search grows with it. No box moves from line to line. With `useReducedMotion`, all of this appears at once, without fading, moving or growing.

**Checked by script** (`geo.mjs`, `check.mjs`), all 11 beats in both layouts:

- No text or box overlaps another, none crosses a line or a cross, and nothing leaves the drawing. The thin lines touch no text.
- `'R'` and `'RX'` at 100 and 200 ms have 8.9 units between them on a phone and 21.6 on a desktop.
- `'answer for rxjs'` is 134.4 units wide. On a phone, it ends 3.3 units before the right edge.
- The tightest pair of texts is `700` and `ms` on the axis, with 4.8 units.
- The text widths are Helvetica's plus 12%, and 0.61 em for the code font.

**Label size**, with the formulas in `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box. These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing |
|---|---|---|---|
| 360 | phone | 10.0px | 342 × 324px |
| 375 | phone | 10.4px | 357 × 338px |
| 390 | phone | 10.9px | 372 × 352px |
| 430 | phone | 12.1px | 412 × 390px |
| 640 | desktop | 10.0px | 492 × 290px |
| 768 | desktop | 12.6px | 620 × 366px |
| 1023 | desktop | 17.8px | 875 × 516px |
| 1024 | desktop | 12.3px | 604 × 356px |
| 1280 | desktop | 17.5px | 860 × 507px |
| 1440 | desktop | 20.7px | 1020 × 602px |
| 1535 | desktop | 22.4px | 1100 × 649px |
| 1536 | desktop | 13.7px | 674 × 397px |
| 1920 | desktop | 13.7px | 674 × 397px |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width: `sm:px-6` in `App.tsx`, `sm:p-6` in `RxJSPage.tsx`, and the story's own padding and border. From 1535px up, the Operators page's own container (`max-w-6xl`, 1152px) is 16px narrower than the formula's. The table takes that into account.

Requirements:

1. 12-unit labels are at least 10px at every width in the table.
2. The `viewBox` is the same on all 11 beats.
3. On a phone, the whole drawing shows without scrolling inside it, and the page doesn't scroll sideways. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`. The code may scroll sideways in its own panel.
4. Code, caption and console use `STORY_SPLIT`: above the drawing, and beside it from 1536px.
5. The drawing has `role="img"` and a label with the beat's title, the time, the text in the search box, what `filter` stopped and why, the state of each search, and the output.

**Not measured:** text widths in a browser, above all `'answer for rxjs'` on a phone, and whether the drawing and its caption fit on one phone screen.

## What changes on the page

**`S/Operators.tsx`:**

- The block "Interactive Operators Visualization" (lines 99 to 105) and the import in line 2 go. **The story stands in the same place**, below "What Are Operators?", which explains `pipe()`. It stands directly in the page's container, not inside a card, whose padding would make it narrower.
- The story's intro: "Someone types into a search box and then clears it. Each line shows one step of the chain, with the time from left to right. A search here takes 300 ms. It is only a timer, and no request is sent. Watch which texts reach `switchMap`."
- Below the story, the takeaway, then three short parts.

**"The corrected lines"**, with the text "Drop `filter` and let every text reach `switchMap`. For a text that is too short, `switchMap` returns an empty list."

```js
const { Subject, timer, map, of, switchMap, tap } = require('rxjs');

typed.pipe(
  map((text) => text.toLowerCase()),
  switchMap((term) => (term.length < 2 ? of([]) : search(term))),
).subscribe((answer) => console.log(answer));
```

Then: "Now the empty text reaches `switchMap` too. At 600 ms, it stops the search for `rxjs`, and the empty list comes at once. The program prints `[]`, `search rx`, `stopped rx`, `search rxjs`, `stopped rxjs`, `[]`."

**"Does this stop a real request?"**: "Not always. `switchMap` only unsubscribes. A request made with a plain `fetch()` runs to its end, and only its result is ignored. `fromFetch` from `rxjs/fetch` aborts the request when `switchMap` unsubscribes."

**"Try operators yourself"**: "In the marble diagram tool, you write a stream, pick operators such as `map` and `filter`, and see the stream that they produce. It doesn't have `switchMap`." With the link "Open the marble diagram tool", to `/rxjs?section=Visualization%20Tool`.

The operator cards below stay, corrected.

**Deleted:** `V/Operators2D.tsx` (752 lines).

**Not changed by the story:** `Sidebar.tsx`, `moduleNavigation.ts` and the section labels. The corrections pull request changes the first two.

**Tests:** the section test holds the label sizes above, the `viewBox` on a phone and on a desktop, that the beat stays when the phone turns, the text under the code, and the words `stopped`, `due at` and `open` on their beats. It also covers reduced motion. The geometry test holds the overlaps and the contrasts. A page test checks the takeaway, the corrected lines, both texts, the link, and that the operator cards are still there. `StoriesOnPhones.test.tsx` covers only the JavaScript stories.

## Checked: does anything else become wrong or break?

- **Imports.** Only `S/Operators.tsx` (lines 2 and 104) uses `Operators2D`.
- **Tests.** No RxJS section has a test today, and no test names the tool. The tests of `MarbleDiagram2D` and of the marble diagram tool aren't touched.
- **Links.** The buttons "Learn Operators" lead to the section `Operators`, which keeps its label.
- **Quiz.** No question describes the tool. The bank goes from 31 to 33 questions, and I found no page or test that counts them. After the corrections, no question contradicts the story: I read all 31. Before them, q15 does.
- **Home.** `src/pages/Home.tsx` says "103+" visualizations in line 247 and "96+" in lines 319, 343 and 376. One tool goes and one story comes, so the story changes neither. That the numbers differ is an older problem.
- **README, `CONTEXT.md` and ADR 0004** describe the marble diagram tool, which stays. None names `Operators2D`.
- **Other modules.** None of them uses `switchMap`.

## Deliberately left out

- **No Playground link.** The Playground can't load RxJS.
- `debounceTime` in the story. The text about simplifications says why it doesn't remove the trap.
- `mergeMap`, `concatMap` and `exhaustMap`. Advanced Operators has them.
- `switchMap` and saving. The report gets the text, and the corrected q15 no longer suggests it.
- An answer and a new text at the same millisecond. Which comes first isn't a rule of `switchMap`, and the times in the story avoid it.
- Errors inside a search, and what completes the output. Beat 11 only says why it is open.
- A drawing of the corrected lines. The owner decided on text and code.
- Animations of `scan`, `delay`, `tap`, `distinct` and `pluck` (decision 5).

## Claim sources

**Run (spec)** is a run listed under "Code". **Run (research)** is a run of the research for this ticket. **Source** is RxJS 7.8.2, `src/internal/`. **Doc** is rxjs.dev, built from the 7.8 line. **Report** is the research report named at the top.

| Beat | Claim | Source |
|---|---|---|
| 1 | Nothing runs before a text comes, and line 15 subscribes to the whole chain | Run (spec). Doc: [Operators guide](https://rxjs.dev/guide/operators) |
| 2 | `map` passes its result on at the same moment | Run (spec): both at 100. Source: `operators/map.ts`, no timer |
| 3 | `filter` stops the text, and nothing goes further | Run (spec). Source: `operators/filter.ts`, "if the predicate returns `true`, then send the value". Doc: [filter](https://rxjs.dev/api/operators/filter), "if `false` the value is not passed to the output Observable" |
| 4 | `filter` passes `rx` on unchanged, at 200 ms | Run (spec) |
| 5 | `switchMap` calls `search` and subscribes to the result | Run (spec). Source: `operators/switchMap.ts`, "Start the next inner subscription" |
| 5 | The answer is due at 500 ms | Code: a start at 200 and `timer(300)` |
| 6 | The search for `rx` is still running at 400 ms | Run (spec): it is stopped after this step |
| 7 | First the stop | Run (spec): `stopped rx` comes before `search rxjs`. Source: `operators/switchMap.ts`, "Cancel the previous inner subscription if there was one" |
| 7 | The timer is cleared, and no answer for `rx` comes | Run (spec): no output for `rx`. Source: `scheduler/AsyncAction.ts` |
| 7 | `tap`'s `unsubscribe` runs only on an unsubscribe, not on complete | Source: `operators/tap.ts`. Run (spec): no line `stopped rxjs` |
| 8 | The new search starts at the same time | Run (spec): both at 400 |
| 8 | Never more than one search runs | Source: `operators/switchMap.ts`. Doc: [switchMap](https://rxjs.dev/api/operators/switchMap), "emitting values only from the most recently projected Observable" |
| 9 | The empty text is stopped, and the search runs on | Run (spec) |
| 10 | The answer comes at 700 ms | Run (spec) |
| 10 | On a real page, results would stand under an empty box | Follows from the run. No real page was tested |
| 11 | Only a value that reaches `switchMap` stops the old search | Run (spec). Source: `operators/filter.ts` and `operators/switchMap.ts` |
| 11 | The output stays open, because the input isn't complete | Run (spec): still open at 5000 ms of virtual time. Source: `operators/switchMap.ts`, "We only complete the result if the source is complete AND we don't have an active inner subscription" |
| Page | The corrected lines stop the search at 600 ms | Run (spec) |
| Page | A plain `fetch` runs on | Run (spec), with a stand-in for `fetch`. Source: `observable/innerFrom.ts`, `fromPromise` has no clean-up |
| Page | `fromFetch` aborts | Run (spec), with the same stand-in. Doc: [fromFetch](https://rxjs.dev/api/fetch/fromFetch), "Will automatically set up an internal AbortController" |

## Quiz

Two questions for `quiz-banks/rxjs.quiz.json`. The bank has 31 questions and ends at `rxjs-q31`. Both are single-choice and reference `Operators` and `Advanced Operators`. Both are exact labels in `moduleNavigation.ts`, before and after G20.

**rxjs-q32**

- Difficulty: `expert`
- Scenario: "A search box runs text$.pipe(filter(t => t.length >= 2), switchMap(t => search(t))). search answers after 300 ms. The user types ja at 0 ms and clears the box at 100 ms."
- Prompt: "What does the subscriber receive?"
- Options:
  1. "Nothing, because clearing the box stops the search"
  2. **"The results for ja, at 300 ms"** (correct, index 1)
  3. "An empty list at 100 ms, then the results for ja"
  4. "An error, because the search was interrupted"
- Explanation: "filter stops the empty text, so switchMap never sees it. Only a value that reaches switchMap stops the previous search. To clear the list, let the short text through and return of([]) for it inside switchMap."
- Tags: `filter`, `switchMap`, `search`, `cancellation`
- Run (`samples.cjs`), 300 of 300 in virtual time: one output, the results for `ja` at 300.

**rxjs-q33**

- Difficulty: `expert`
- Scenario: "A page uses term$.pipe(switchMap(t => from(fetch('/search?q=' + t)))). A second term arrives while the first request is still running."
- Prompt: "What happens to the first request?"
- Options:
  1. "switchMap aborts it, and the browser stops the download"
  2. **"It keeps running, but its result is ignored"** (correct, index 1)
  3. "It keeps running, and its result is delivered after the second one"
  4. "The second request waits until it has finished"
- Explanation: "switchMap unsubscribes from the first inner Observable. A promise has no way to be cancelled, so the request goes on. fromFetch from rxjs/fetch passes an AbortSignal and aborts the request on unsubscribe."
- Tags: `switchMap`, `fetch`, `fromFetch`, `cancellation`
- Run (`samples.cjs`), with a stand-in for `fetch`: both requests finished, and one output came. Not run in a browser.

**Neither gives the story's example away.** q32 has another text, other times and only one search. It asks for the rule in a new case. q33 is about requests, which the story doesn't have. The corrected explanation of q15 names the same rule, but a learner sees it only after answering.

## UNSOURCED

- **Browsers, real requests and other versions of RxJS.** Only RxJS 7.8.2 in Node on Windows was run.
- **The new samples as whole programs.** Their RxJS parts were run with stand-ins. The parts that need React, a form, a WebSocket or a server were only read, and so were the texts marked Read.
- **npm's number** in G7 and **RxViz** in I4 come from the research. I didn't check them again.
- Until the corrections pull request adds the proposed text, beats 3, 7, 9 and 11 are outside the report. They rest on the runs and the sources above.
- How common the wrong ideas under "Aha beats" are. They aren't measured.

## Open questions

1. **The takeaway.** Is this sentence right? "`switchMap` stops the old search only when a new value reaches it. A value that `filter` stops never gets there. So let the empty text through, and answer it inside `switchMap`." *Recommendation: yes. It names the rule, the reason and the way out.*
2. **What I found while checking.** Should X1 to X3 go into the same corrections pull request? X1 is a third sample with the story's own mistake. X2 is seven import lines, and X3 is one line. *Recommendation: yes. The same files change anyway, and the story would contradict X1.*
3. **The sidebar.** Should "Advanced Operators" and "Real-World Examples" head their groups, instead of "Advanced Concepts" and "Real-World Applications"? *Recommendation: yes. Every other group in the sidebar is headed by a page, and today the two names open the Introduction.*
