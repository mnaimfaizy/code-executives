/**
 * Link state for a link that opens a scenario from further down a page: `state={SHOW_SCENARIO}`.
 * Without it, the reader stays where the link was and doesn't see the scenario.
 */
export const SHOW_SCENARIO = { showScenario: true } as const;
