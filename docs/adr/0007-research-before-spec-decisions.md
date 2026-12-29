# 0007: Research before spec decisions

- Status: accepted (2026-12-27)

## Context

The owner decides what a story teaches by answering the architect's questions. While the spec for "Where a callback waits" (#268) was being discussed, the architect explained how `fetch` callbacks are queued from memory and asked the owner to choose based on that. An agent's memory can be wrong and sounds the same when it is, and the owner would have been deciding on something nobody had checked.

## Decision

A research sub-agent establishes the technical facts before the owner is asked to decide on them. The full rule is in [AGENTS.md](../../AGENTS.md#agents-the-architect-and-the-specialists).

Questions of taste or scope, such as how a story should end, need no research.

## Consequences

- Questions take longer to reach the owner. Researching the next ticket while the current one is being discussed hides most of the wait.
- The findings feed the spec's claim sources, so fewer claims end up marked UNSOURCED.
- A finding that contradicts `docs/RESEARCH/` or a page of the site is reported to the owner, not silently worked around.
