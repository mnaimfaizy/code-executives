# Working notes for the #276 spec

Never merge this branch. It holds working notes, not site content.

- `276/database-facts.md`: research for #275 and #276. The part for #276 starts at the heading "#276 Two concurrent transactions, one isolation choice".
- `276/postgres-run/`: the test script and its output on PostgreSQL 18.1, from the official `postgres:18.1-alpine` image. Four runs gave the same output.
- `276/spec-checks/`: the spec writer's simulation and layout scripts, with their logs. Nobody else has checked them yet. Some read files by relative path and may need a small change to run.

The draft spec is on the branch `docs/scenario-spec-two-sales-one-stock`.
