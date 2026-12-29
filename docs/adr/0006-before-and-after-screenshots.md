# 0006: Before and after screenshots in pull requests

- Status: accepted (2026-12-26)

## Context

The owner reviews pull requests by looking at the result. Descriptions explained the change and listed the checks, but some visible changes came without clear pictures, so judging them meant running both versions.

Some pull requests are built on cloud machines with no browser, and the repository has no preview deployment, so a capture isn't always possible.

## Decision

A pull request with a visible change shows before and after screenshots in its description. The full rule is in [AGENTS.md](../../AGENTS.md#pull-requests), so people, coding agents and Copilot code review all read the same one.

When a capture isn't possible, the description says so and gives the steps to see both states. A mock-up or a drawing never stands in for a capture, because it shows what was meant and not what was built.

## Consequences

- The screenshot files stay out of `main`, so they don't add to its history.
- How the pictures are hosted is left open. A preview deployment or a CI job that takes them can be decided separately.
