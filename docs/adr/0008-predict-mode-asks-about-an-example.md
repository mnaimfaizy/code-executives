# 0008: Predict mode asks about an example's own run

- Status: accepted (2026-12-30)
- Glossary: [CONTEXT.md](../../CONTEXT.md) (predict mode, question, example, step)
- Ticket: #289. Evidence: [Playground Design Research](../RESEARCH/Playground%20Design%20Research.md), section D

## Context

The Playground shows what a run did, step by step, and a learner can watch it without thinking ahead. Our research ranks predicting the next step before seeing it as the best return on effort for the Playground. The evidence is that what a learner does with a visualization matters more than what it draws; it is weaker on how large the effect of predicting alone is.

Two rules bound it. A trace is never presented as a story and has no captions ([ADR 0004](0004-playground-traces-share-the-snapshot.md)), and only what a check proves counts as progress ([ADR 0005](0005-progress-and-milestones-not-gamification.md)).

## Decision

The first five were chosen by the owner.

1. **Questions belong to examples, not to exercises.** An example's code is known, so a question can be tied to one of its steps. An exercise's code is the learner's own.
2. **An author picks the moment and the kind of question; the answer comes from the run.** `Example.questions` holds a step, a kind and wrong choices, never the right one. A test puts every question to a real run of its example and fails when one no longer fits.
3. **Three kinds to start with:** what the Console prints next, which callback runs next, and what a variable holds after the next line.
4. **A Predict switch, off until the learner turns it on, and a "Show me" button on every question.** No time limit, no second try, and nothing is stored or counted.
5. **The learner picks from three to five choices.**
6. **A question is a gate.** Its step stays closed, whichever way the learner steps, plays or drags, until the question is answered or shown. Every way of stepping on leads to the question.
7. **Nothing on the page gives the answer first.** While a run asks questions, the Console shows only what was printed up to the current step. Python's steps don't record printing, so there it waits for the last answer. The narration and the step table never look ahead. While a question about the callback that runs next is still to be answered, nothing marks an entry as next, and at the question itself the entries of the queues are covered, because they stand in the order they run. Stepping back shows them.
8. **A change to the code ends the questions for that run.** They are about the example as it was.

The question and its result are words of the interface about the run, made from the trace. They explain nothing the trace doesn't hold, so they are not captions.

## Considered options

- **Questions made from the trace alone.** They would work on any code, but most value changes are dull, and the trace can't tell which moment teaches something.
- **Answers written by hand.** Better wording, but an answer goes stale without a sign when the example or the tracer changes.
- **"Which line runs next?"** Left out: a trace lights the calling line again after a call returns, and shows no step for a loop's last test, so a learner can be right and be told otherwise.
- **The Console always follows the step.** Left out: with Predict off, a learner who runs code wants to see its output at once.

## Consequences

- An example whose comments list its output can't ask about it. The JavaScript sections' samples have such comments, and their lessons show the same code, so they ask nothing yet. The comments that gave the counts away in "Closures & Scope" are gone.
- Python can't ask what is printed next until its steps record printing.
- A change to an example or to the tracer that moves a step fails the test of its questions, as it already does for the stories' links.
