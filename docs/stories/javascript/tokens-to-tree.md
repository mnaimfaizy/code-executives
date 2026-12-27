# From Tokens to a Tree

- Module / section: javascript › Parser & AST Generation
- Story id: `tokens-to-tree`
- Question: A line of code is a flat row of tokens. How does the parser's tree show which operator goes first?
- Sources: `docs/RESEARCH/JavaScript Execution Flow Report.md` › 2.3.1 (source code is broken into tokens, and the tokens are used to build the AST). The report says nothing about precedence, brackets, node names or the order in which nodes are made. Wording to add is proposed in "Claims to add to the report". Quiz ids it supports: javascript-q04 (parsing comes before bytecode), q09 (the parser produces the structure a tool inspects), q21 (a lint rule reads the AST), plus two new questions (see "Quiz").
- Status: approved by the owner on 2026-12-27, with all recommendations (see "Approved decisions" at the end)
- Ticket: #267

## Decided by the owner

1. The story teaches **precedence**: the tree's shape holds the order of the maths.
2. It ends with a **second line with brackets**: same names and operators, a different tree, brackets in neither tree. A syntax-error ending was rejected, because it needs a second program.
3. The code is the two lines below.
4. Only the **calculation's nodes** are drawn, five per tree, with their ESTree names. A caption says the outer `const` nodes exist and are not drawn.
5. Nodes appear **in the order the parser finishes them**. Captions say what each loose node waits for.
6. The **whole token row appears first**, and a caption says that real engines read tokens as the parser asks for them (worded for V8, the engine checked). The rows show only the calculation's tokens.
7. **2D only**: no 3D view and no 2D/3D toggle.
8. **Both trees stay**, side by side on desktop and stacked on a phone. The first fades while the second is built; the last beat shows both clearly.
9. The page's interactive parser tool is **replaced by the story**. The explanatory text stays.
10. The research report gets a short sourced paragraph.
11. The quiz gets two new questions.

## Code

```js
const total = price + tax * 2;
const both = (price + tax) * 2;
```

Checked on 2026-12-27 with Node 26.12.1:

- `node --check` accepts it, so it **parses** as written.
- Running it stops at line 1 with `ReferenceError: price is not defined`. The template asks for a runnable snippet, see approved decision 1. The code is not changed here.
- With `const price = 10, tax = 3;` above it, `total` is 16 and `both` is 26. Beat 12 uses these numbers.

## What a real parser does

Checked with the parsers in `node_modules`: acorn 8.19.0, espree 10.4.0 and TypeScript 5.9.3. The order was logged from acorn's `next` (a token is taken) and `finishNode` (a node is made).

|                                  | Line 1                        | Line 2                                |
| -------------------------------- | ----------------------------- | ------------------------------------- |
| Calculation's tokens             | `price` `+` `tax` `*` `2` (5) | `(` `price` `+` `tax` `)` `*` `2` (7) |
| Tree (acorn, espree)             | `price + [tax * 2]`           | `[price + tax] * 2`                   |
| Order nodes are finished (acorn) | `price`, `tax`, `2`, `*`, `+` | `price`, `tax`, `+`, `2`, `*`         |

The trees and both orders match the outline. Three details matter for the captions:

- **One token of look-ahead is real.** In acorn the node for `tax` is made after `*` has been scanned, but before the parser takes it. V8's scanner also has a `peek()` with "one token look-ahead", and its binary-expression loop compares the precedence of that token.
- **In line 2, `+` is finished before `)` is taken.** `)` is only the _next_ token at that moment. Beat 10 says it that way round.
- **"No node for brackets" is true of ESTree, not of every tool.** TypeScript's own tree has a `ParenthesizedExpression` here, and so does acorn when its `preserveParens` option is on. Babel makes no node, but marks the `+` node as parenthesized. The captions say "these trees", and the quiz question must name ESTree.

The node names are ESTree's. V8 has its own names for the same nodes (`BinaryOperation`, `VariableProxy`, `Literal` in `src/ast/ast.h`), so no caption may say that an engine uses the ESTree names.

## Regions and entities

Two **panels**, one per source line. Each has its full source line as a heading, then a token row, then a tree. The heading keeps `const total =` visible, although it has no tokens in the row.

| Region     | Entities | Grid                                   |
| ---------- | -------- | -------------------------------------- |
| `tokens-1` | 5 tokens | 5 × 1                                  |
| `tree-1`   | 5 nodes  | 4 × 3                                  |
| `tokens-2` | 7 tokens | **7 × 1, breaks the contract** (below) |
| `tree-2`   | 5 nodes  | 4 × 3                                  |

**Token**: `id`, `line`, `text`, `cell`, and a `state`:

| State     | Meaning                                                                      |
| --------- | ---------------------------------------------------------------------------- |
| `unread`  | the parser has not reached it                                                |
| `next`    | the parser is looking at it and has not taken it. At most one token per beat |
| `waiting` | taken, but unfinished: an operator without its node, or `(` without its `)`  |
| `read`    | taken and finished                                                           |

**Node**: `id`, `line`, `type`, `text` (ESTree's `operator`, `name` or `value`), `cell`, and for a BinaryExpression `left` and `right`, which are node ids. A node's card shows `type` and `text`. A node has no `state`: whether it is loose is derived from the links, so the two cannot disagree.

**Focus keys**: token ids, node ids, the links `<node id>.left` and `<node id>.right`, and the panels `line-1` and `line-2`.

This is a snapshot of its own. It does not use the shared stack-and-heap types.

### Fixed cells

Columns and rows count from 0. Row 0 is the top of the tree.

| Token (line 1) | Text    | Cell |     | Token (line 2) | Text    | Cell |
| -------------- | ------- | ---- | --- | -------------- | ------- | ---- |
| `t1-price`     | `price` | 0,0  |     | `t2-open`      | `(`     | 0,0  |
| `t1-plus`      | `+`     | 1,0  |     | `t2-price`     | `price` | 1,0  |
| `t1-tax`       | `tax`   | 2,0  |     | `t2-plus`      | `+`     | 2,0  |
| `t1-times`     | `*`     | 3,0  |     | `t2-tax`       | `tax`   | 3,0  |
| `t1-two`       | `2`     | 4,0  |     | `t2-close`     | `)`     | 4,0  |
|                |         |      |     | `t2-times`     | `*`     | 5,0  |
|                |         |      |     | `t2-two`       | `2`     | 6,0  |

| Node (line 1) | Type, text           | Cell | left / right            |     | Node (line 2) | Type, text           | Cell | left / right          |
| ------------- | -------------------- | ---- | ----------------------- | --- | ------------- | -------------------- | ---- | --------------------- |
| `n1-price`    | Identifier `price`   | 0,1  |                         |     | `n2-price`    | Identifier `price`   | 0,2  |                       |
| `n1-tax`      | Identifier `tax`     | 1,2  |                         |     | `n2-tax`      | Identifier `tax`     | 2,2  |                       |
| `n1-two`      | Literal `2`          | 3,2  |                         |     | `n2-plus`     | BinaryExpression `+` | 1,1  | `n2-price` / `n2-tax` |
| `n1-times`    | BinaryExpression `*` | 2,1  | `n1-tax` / `n1-two`     |     | `n2-two`      | Literal `2`          | 3,1  |                       |
| `n1-plus`     | BinaryExpression `+` | 1,0  | `n1-price` / `n1-times` |     | `n2-times`    | BinaryExpression `*` | 2,0  | `n2-plus` / `n2-two`  |

```text
line 1                         line 2

      +                                  *
   /     \                            /     \
price      *                        +         2
         /   \                    /   \
       tax     2               price    tax
```

Every parent stands between its two children, no links cross, and two cards in one row are always two columns apart. That leaves room for the longest label, `BinaryExpression`. A node appears in its final cell and never moves, so a loose node already stands where its parent will reach it.

### The seven-token row breaks the 4 × 3 grid

The `beat-model` skill suggests at most 4 × 3 cells per region, because larger grids crowd labels. The trees fit. Line 2's token row does not, and line 1's is one too wide as well.

- **A. Allow one row of 7 × 1 for token rows (recommended).** The rule is there to protect labels, and these have at most five characters. In a 444-unit phone drawing, 7 cells are about 60 units each, and `price` at 12 units needs about 40. A test holds the row to one line, at most 7 cells and at most 5 characters per token.
- **B. Wrap into 4 + 3.** This keeps the rule, but the row is no longer one flat line, and "flat" is what beat 2 teaches. The break would fall inside the brackets.
- **C. Leave out the brackets.** This also misses the rule (5 × 1) and removes the ending.

The owner chose A: approved decision 2.

## Shots

| Shot     | Must keep in frame                                                  |
| -------- | ------------------------------------------------------------------- |
| overview | both panels: headings, token rows and trees                         |
| line-1   | line 1's heading, token row and all of `tree-1`'s cells, with links |
| line-2   | line 2's heading, token row and all of `tree-2`'s cells, with links |

In 2D the whole drawing always shows, so a shot only sets the emphasis. During `line-2`, panel 1 is faded. During `overview`, nothing is faded. The fade is derived from the shot (`isFaded(beat, line)`) and is not a field.

## Beats

| #   | id              | Line | Shot     | Focus                                                   | Title                                     | Caption (≤ 60 words)                                                                                                                                                                                                                                                                         |
| --- | --------------- | ---- | -------- | ------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | two-lines       | 1    | overview | `line-1`, `line-2`                                      | Two lines, the same names and operators   | Both lines use the same names, the same `2`, and the same operators in the same order. Only the brackets differ. Before an engine can run them, its parser turns the text into a tree. Will the two trees have the same shape?                                                               |
| 2   | flat-row        | 1    | line-1   | `t1-price`, `t1-plus`, `t1-tax`, `t1-times`, `t1-two`   | Line 1's calculation is a flat row        | The text is split into tokens. These five are the calculation; the tokens of `const total =` come before them and are not drawn. Nothing in the row says which operator goes first. We show the whole row at once, but engines such as V8 read each token when the parser asks for it.     |
| 3   | first-name      | 1    | line-1   | `t1-price`, `n1-price`, `t1-plus`                       | `price` becomes a node                    | The parser takes `price` and makes an Identifier node. That name comes from ESTree, a tree format many JavaScript tools share. The next token is `+`, so `price` will be the left side of an addition. The node is loose for now: it waits for the `+` node, which needs a right side first. |
| 4   | plus-waits      | 1    | line-1   | `n1-tax`, `t1-plus`, `t1-times`                         | `+` has to wait                           | `tax` becomes a node. Is it the right side of `+`? The parser looks one token ahead and sees `*`, which has higher precedence than `+`. So `tax` belongs to `*`, and `+` waits. Two nodes are loose: `price` waits for `+`, and `tax` waits for `*`.                                         |
| 5   | last-token      | 1    | line-1   | `t1-two`, `n1-two`, `t1-times`                          | `2` becomes a node                        | The parser takes `*`, then `2`, which becomes a Literal node: a value written directly in the code. Three nodes are loose now. `tax` and `2` wait for the `*` node, and `price` still waits for `+`. The calculation has no more tokens, so nothing else can claim the `2`.                  |
| 6   | times-joins     | 1    | line-1   | `n1-times`, `n1-times.left`, `n1-times.right`           | `*` joins `tax` and `2`                   | `*` has both sides, so the parser makes its node, a BinaryExpression, with `tax` and `2` below it. In the text `*` comes after `+`, but its node is made first. `price` and the `*` node are loose: both wait for `+`, which now has its right side.                                         |
| 7   | plus-on-top     | 1    | line-1   | `n1-plus`, `n1-plus.left`, `n1-plus.right`              | `+` goes on top                           | `+` joins `price` and the whole `*` node, and the calculation's tree is done. `+` is on top because it needs the result of the `*` below it. So the shape holds the order of the maths. Nodes for the `const` declaration sit above this tree; we do not draw them.                          |
| 8   | second-row      | 2    | line-2   | `t2-open`, `t2-close`                                   | Line 2 has two more tokens                | Line 2's calculation is a flat row too, again without its `const both =`. It has the same five tokens as line 1, plus `(` and `)`. The first tree stays, faded, so you can compare. Which operator will get its node first this time?                                                        |
| 9   | inside-brackets | 2    | line-2   | `n2-price`, `n2-tax`, `t2-close`                        | Inside the brackets, no `*` follows `tax` | The parser takes `(` and starts on what is inside. `price` and `tax` become nodes, both loose, both waiting for `+`. In line 1 the token after `tax` was `*`, and `+` had to wait. Here the next token is `)`, so no other operator can claim `tax`.                                         |
| 10  | plus-first      | 2    | line-2   | `n2-plus`, `n2-plus.left`, `n2-plus.right`, `t2-close`  | `)` comes next, so `+` is finished        | Because `)` comes next, the parser makes the `+` node with `price` and `tax` below it, and then takes `)`. This time `+` is first. The brackets decided that, but they get no node themselves. The `+` node is loose: it waits for `*`, the next token.                                      |
| 11  | times-on-top    | 2    | line-2   | `n2-two`, `n2-times`, `n2-times.left`, `n2-times.right` | This time `*` goes on top                 | The parser takes `*`, and `2` becomes a Literal node. No tokens are left, so `*` joins the whole `+` node and the `2`. Now `*` is on top, and it needs the result of the `+` below it. The brackets moved the addition down the tree.                                                        |
| 12  | two-trees       | 2    | overview | `n1-plus`, `n2-times`                                   | Same parts, two different trees           | Both trees have the same five parts, but a different operator on top. With a `price` of 10 and a `tax` of 3, line 1 gives 16 and line 2 gives 26. The brackets are in the token row, but in neither tree. They are not needed there: the shape already holds the order.                      |

12 beats.

### Full snapshots

Every beat lists every token and node present. "Line 1 done" means all five line 1 tokens `read` and all five line 1 nodes with their links, exactly as on beat 7.

| #   | Tokens: read                                                        | waiting               | next       | unread                                                | Nodes present                     | Loose nodes                 |
| --- | ------------------------------------------------------------------- | --------------------- | ---------- | ----------------------------------------------------- | --------------------------------- | --------------------------- |
| 1   | none drawn                                                          |                       |            |                                                       | none                              |                             |
| 2   |                                                                     |                       |            | `t1-price`, `t1-plus`, `t1-tax`, `t1-times`, `t1-two` | none                              |                             |
| 3   | `t1-price`                                                          |                       | `t1-plus`  | `t1-tax`, `t1-times`, `t1-two`                        | `n1-price`                        | `n1-price`                  |
| 4   | `t1-price`, `t1-tax`                                                | `t1-plus`             | `t1-times` | `t1-two`                                              | `n1-price`, `n1-tax`              | both                        |
| 5   | `t1-price`, `t1-tax`, `t1-two`                                      | `t1-plus`, `t1-times` |            |                                                       | `n1-price`, `n1-tax`, `n1-two`    | all three                   |
| 6   | `t1-price`, `t1-tax`, `t1-times`, `t1-two`                          | `t1-plus`             |            |                                                       | the three above, `n1-times`       | `n1-price`, `n1-times`      |
| 7   | all five                                                            |                       |            |                                                       | the four above, `n1-plus`         | none: `n1-plus` is the top  |
| 8   | line 1 done                                                         |                       |            | all seven of line 2                                   | line 1 done                       | none                        |
| 9   | line 1 done, `t2-price`, `t2-tax`                                   | `t2-open`, `t2-plus`  | `t2-close` | `t2-times`, `t2-two`                                  | line 1 done, `n2-price`, `n2-tax` | `n2-price`, `n2-tax`        |
| 10  | line 1 done, `t2-open`, `t2-price`, `t2-plus`, `t2-tax`, `t2-close` |                       | `t2-times` | `t2-two`                                              | as beat 9, `n2-plus`              | `n2-plus`                   |
| 11  | line 1 done, all seven of line 2                                    |                       |            |                                                       | as beat 10, `n2-two`, `n2-times`  | none: `n2-times` is the top |
| 12  | as beat 11                                                          |                       |            |                                                       | as beat 11                        | none                        |

- The node order inside a snapshot is the order of finishing, so beat 11 lists `n2-two` before `n2-times`.
- On beats 5, 6 and 11 there is no `next` token. The real next token is `;`, which is not part of the calculation and not drawn.
- On beat 1 both panels show only their heading. Panel 2 keeps its heading, and no tokens, until beat 8.
- Beats 9 and 11 each add two nodes. The outline sets this; line 2 repeats steps the learner has already seen one at a time.

## Aha beats

| Beat                 | Naive model it breaks                                                       | Helper that proves it                                                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **#4 `plus-waits`**  | "The parser joins things from left to right, so `price + tax` comes first." | `nextToken(beat)` is `*`, `precedence('*') > precedence('+')`, `t1-plus` is `waiting`, and `parentOf(beat, 'n1-tax')` is undefined. On beat 6 that parent is `n1-times`. |
| **#10 `plus-first`** | "`*` always comes first."                                                   | `finishOrder(1)` has `*` before `+`; `finishOrder(2)` has `+` before `*`. On beat 9 `nextToken` is `)`, which has no precedence.                                         |
| **#12 `two-trees`**  | "Brackets are part of the tree", and "same parts, same tree".               | `partsOf(1)` equals `partsOf(2)`, while `shapeOf(1)` and `shapeOf(2)` differ. Tokens `(` and `)` exist on this beat, and no node has either as its `text`.               |

Beat 1 asks whether the trees will match, and beat 12 answers. Beat 8 asks which operator is first, and beat 10 answers.

Helpers, all pure:

- `nextToken(beat)`: the token in state `next`, or undefined.
- `precedence(text)`: a number for `+` and `*`, undefined for anything else.
- `getLinks(beat)`: parent, side and child of every `left` and `right`.
- `parentOf(beat, nodeId)`, `looseNodes(beat)`: from the links. A node is loose when it has no parent and is not the top of a finished tree.
- `finishOrder(line)`: node texts in the order they first appear, and in snapshot order within a beat.
- `partsOf(line)`, `shapeOf(line)`: from beat 12, the sorted node texts, and the tree written with explicit grouping, e.g. `(price + (tax * 2))`.
- `evaluate(line, { price, tax })`: works the tree out from the bottom up.
- `isFaded(beat, line)`, `isFocused(beat, key)`.

## What the beat model's tests must prove

Besides the usual checks (12 beats, unique ids, valid lines, every link target and focus key exists, no two entities of a region share a cell):

1. One test per aha beat, as in the table above.
2. **Stable entities.** Token and node ids keep their cell, `text` and `line` on every beat, and no entity disappears once drawn.
3. **Children first.** On every beat, a node's `left` and `right` come before it in the snapshot.
4. **Loose nodes.** `looseNodes` equals the last column of the snapshot table on every beat.
5. **The numbers on beat 12.** `evaluate` gives 16 and 26 for a price of 10 and a tax of 3.
6. **Token rows.** Joined, each row's tokens equal the text after `=` in its source line, without spaces and `;`. Each row is one line of at most 7 cells, with at most 5 characters per token.

7. **The same as a real parser.** `acorn` is already a direct dependency in `package.json`, so the test can parse `STORY_CODE` with it. Its two trees must equal the trees on beat 12 (`type`, `text`, `left`, `right`), and its tokens after each `=` must equal the token rows. The order of finishing can be checked the same way, by extending acorn's `finishNode` as was done for this spec. Only the test imports acorn, never the beat model.

## The 2D view on desktop and on a phone

The phone rules follow the existing stories: `usePhoneScreen` (below 640px), `STORY_PHONE_BLEED`, a portrait drawing 444 units wide, and labels held to 10px with `labelPx`.

**Desktop:** panels side by side, line 1 on the left. The drawing is at most 800 units wide, so 12-unit labels are at least 10px at 1536px, where the code moves beside the picture.

**Phone:** panels stacked, line 1 above line 2. The requirement, which can be checked in a test:

1. The portrait `viewBox` is **444 units wide** and **at most 660 units high**, and is the same on all 12 beats.
2. On a 390px-wide page, `labelPx(390, { view, inset: 2 })` is **at least 10** for 12-unit labels, and no text in the drawing is below 12 units.
3. The drawing is therefore at most 372 × 553px, so **both trees show at once without scrolling** when the drawing is scrolled into view. The requirement assumes at least 600px of visible height; this has not been measured on a real phone.

The height is reachable: per panel, a 20-unit heading, a 34-unit token row, three 52-unit rows of nodes, and gaps of 12, 16, 26 and 26 units come to 290 units. Two panels with a 16-unit gap and 4 units at the edges come to 604.

The width is reachable: with 130-unit cards and columns about 98 units apart, two cards in one row (always two columns apart) have about 66 units between them.

As in the other stories, the code panel, caption and controls stand above and below the drawing on a phone. "One screen" covers the drawing, not the caption with it.

**Fading** must not make the first tree unreadable: use lighter borders and fills and grey text with a contrast of at least 4.5:1, not a low opacity on the whole panel. Loose, waiting and next must differ by more than colour (for example a dashed border and a small word). Motion follows `useReducedMotion`.

## What this replaces in the section

In `src/features/javascript/components/sections/ParserAST.tsx`, the "2D Visualization: Parser & AST" block goes, with everything only it uses: `tokenize`, `parseExpression` and its two helpers, the `AST2D` canvas, the JS and DSL samples, and the runner state. The hero, "Role in JavaScript Engine", "Parsing Process" and the Key Insight box stay.

Reason: the tool cannot parse the story's own code. Run from `main`, it returns only `Unknown(const)` for line 1, and only `Identifier(price)` for `price + tax * 2`. The architect ran the tool's code from `main` on 2026-12-27. Reading `parseExpression` explains it: it looks at one token and returns, and it has no case for operators or `const`.

The shared `Editor`, `OutputPanel`, `TwoDLayout` and `useRunner` stay, because other sections import them. The section has no Playground link today.

## Deliberately left out

- Syntax errors (owner's decision 2).
- Operators of equal precedence and associativity (`a - b - c`), and `**`.
- The other uses of brackets: calls, arrow functions, `if`.
- The nodes above the calculation, except for one sentence on beat 7.
- What happens after the tree: bytecode (q04).
- How characters become tokens.
- V8's own node names, and tools that do keep a node for brackets.

## Claim sources

"Report" is `docs/RESEARCH/JavaScript Execution Flow Report.md`.

| Beat            | Claim                                                                      | Source                                               |
| --------------- | -------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1, 2            | Source text becomes tokens, and tokens become a tree, before the code runs | Report › 2.3.1                                       |
| 2, 8            | The tokens of each calculation, and that the declaration has more          | acorn's tokenizer                                    |
| 3 to 7, 9 to 11 | The nodes, their links, and the order they are finished                    | acorn, run on this code; espree gives the same trees |
| 12              | 16 and 26                                                                  | Running the code with the two values declared        |

## Claims to add to the report

The report does not back these claims yet. The sources were opened and read on 2026-12-27.

| Beat      | Claim                                                                                                       | Primary source and what it says                                                                                                                                                                                                                                                                                                                                                          |
| --------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4, 6      | `*` has higher precedence than `+`, so it takes the operand between them                                    | ECMA-262, [Additive Operators](https://tc39.es/ecma262/#sec-additive-operators) (13.8): the right side of `+` is a MultiplicativeExpression, so it can be all of `tax * 2`. [Multiplicative Operators](https://tc39.es/ecma262/#sec-multiplicative-operators) (13.7): neither side of `*` can be a bare addition. That page does not use the word "precedence"; the grammar expresses it |
| 7, 11, 12 | An operator needs the results of the nodes below it                                                         | ECMA-262, [EvaluateStringOrNumericBinaryExpression](https://tc39.es/ecma262/#sec-evaluatestringornumericbinaryexpression) (13.15.4): it evaluates the left and the right operand, then applies the operator                                                                                                                                                                              |
| 9, 10     | Brackets group an expression                                                                                | ECMA-262, 13.2: a ParenthesizedExpression is `(` Expression `)`. [The Grouping Operator](https://tc39.es/ecma262/#sec-grouping-operator) (13.2.9): evaluating it returns the evaluation of the expression inside                                                                                                                                                                         |
| 3, 5, 6   | The names Identifier, Literal and BinaryExpression, and a BinaryExpression's `operator`, `left` and `right` | ESTree, [es5.md](https://github.com/estree/estree/blob/master/es5.md)                                                                                                                                                                                                                                                                                                                    |
| 3         | Many tools share ESTree                                                                                     | ESTree, [README](https://github.com/estree/estree): "a lingua franca for tools that manipulate JavaScript source code"                                                                                                                                                                                                                                                                   |
| 7         | The declaration has nodes above the calculation                                                             | ESTree, es5.md: a VariableDeclaration holds VariableDeclarators, whose `init` is an expression                                                                                                                                                                                                                                                                                           |
| 10, 12    | Brackets get no node in ESTree                                                                              | ESTree defines none: the words "parenthesis" and "bracket" appear in none of es5.md, es2015 to es2022 and es2025. This is an absence, not a statement, but acorn and espree confirm it on this code                                                                                                                                                                                      |
| 2         | Engines read tokens when the parser asks                                                                    | V8, [scanner.h](https://github.com/v8/v8/blob/main/src/parsing/scanner.h): `Next()` "returns the next token and advances input", and `peek()` is "one token look-ahead". Read for V8 only, so the caption names V8                                                                                                                                                                         |

### Proposed wording

To add at the end of 2.3.1, with three new entries in "Works cited". The numbers follow the current last entry, 48:

> Tokens form a flat row, but the tree has a shape, and that shape records which operator applies to what. In `price + tax * 2`, multiplication has higher **precedence** than addition: the language's grammar lets the right side of `+` be a whole multiplication, but does not let a side of `*` be a bare addition.49 The multiplication therefore becomes a node below the addition, and since an operator needs the values of its operands first, it is worked out before the addition.49 Brackets change the grouping: in `(price + tax) * 2`, the addition becomes the lower node. Many JavaScript tools describe these trees with the node names of the ESTree format: a name used as a value is an `Identifier`, a value written in the code is a `Literal`, and an operator with two sides is a `BinaryExpression` with a `left` and a `right`.50 ESTree has no node for brackets, because the shape already holds the grouping; some tools with their own format do keep one. Engines use their own node names. V8's parser does not wait for the complete row of tokens: it takes them one at a time and can look at the next one before it decides.51

> 49\. ECMAScript Language Specification (ECMA-262), "Additive Operators", "Multiplicative Operators", "The Grouping Operator" and "EvaluateStringOrNumericBinaryExpression", accessed December 27, 2026, https://tc39.es/ecma262/
>
> 50\. The ESTree Spec, "ES5", accessed December 27, 2026, https://github.com/estree/estree/blob/master/es5.md
>
> 51\. V8 source code, "src/parsing/scanner.h", accessed December 27, 2026, https://github.com/v8/v8/blob/main/src/parsing/scanner.h

Source 51 is beyond the two the owner named (ECMA-262 and ESTree). Neither of those says when an engine reads its tokens.

## Quiz

Two questions for `quiz-banks/javascript.quiz.json`, described here and worded later by the quiz specialist. The bank has 36 questions, ending at `javascript-q36`, so the next free ids are **q37** and **q38**. Both reference `Parser & AST Generation`. Existing ids stay as they are.

- **javascript-q37: which operator is at the top of the tree?** Gives a calculation without brackets, with two operators of different precedence, and asks for the type and operator of the top node. The main wrong answer is the operator that is worked out first. It must not use `price`, `tax` or `2`, and should use another pair than `+` and `*`, for example `-` and `/`.
- **javascript-q38: what happens to brackets?** Gives a bracketed calculation with other names and numbers and asks what an ESTree tree contains for the brackets. Correct: no node of their own, only a different shape. Wrong answers: a node for the brackets, brackets kept in the operator's node, brackets ignored so that the tree is the same as without them. The question must name ESTree, because TypeScript's tree does have such a node.

## UNSOURCED

- Until the paragraph above is added, every row of "Claims to add to the report" is outside the report.

## Approved decisions

Approved by the owner on 2026-12-27, together with the proposed wording for the report:

1. **The snippet stays at two lines** and does not declare `price` and `tax`. The section's intro says "this code is only parsed, not run". There is no Playground link.
2. **A token row may be 7 × 1**, beyond the contract's 4 × 3, for this story only. A test holds it to one line, at most 7 cells and at most 5 characters per token.
3. **The report cites V8's source** as a third source, next to ECMA-262 and ESTree.
