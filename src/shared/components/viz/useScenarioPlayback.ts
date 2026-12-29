import { useCallback, useEffect, useMemo, useState } from 'react';
import type { StoryPlayback, StorySpeed } from './useStoryPlayback';

export interface ScenarioOption {
  id: string;
  label: string;
}

/** What every scenario's beat has, whatever its picture shows (docs/adr/0003). */
export interface ScenarioStep {
  id: string;
  title: string;
  /** `code` in backticks is drawn as code. */
  caption: string;
  /** Cast id. */
  actor: string;
  time: string;
  choice?: { question: string; options: ScenarioOption[] };
  outcome?: string;
  /** On an ending that does not solve the problem: the words that say so. Its outcome is not green. */
  outcomeWrong?: true | string;
}

/** How long a beat stays up while the scenario plays by itself. */
const SPEED_MS: Record<StorySpeed, number> = { slow: 7000, normal: 5000, fast: 3000 };

export interface ScenarioPlayback<B extends ScenarioStep> extends StoryPlayback {
  /** The beats up to the next open choice, or to the ending. */
  route: B[];
  beat: B;
  /** On a beat whose choice is still open. */
  atChoice: boolean;
  /** On the last beat of an ending. */
  atEnding: boolean;
  /** Number of choices the learner has made on the way to this beat. */
  choicesMade: number;
  choose: (optionId: string) => void;
  /** Back to the last choice, with its pick cleared. */
  tryOtherPath: () => void;
  /** Back to the first choice, with every pick cleared. */
  toFirstChoice: () => void;
}

/** Number of choice points the learner has passed before reaching `route[index]`. */
const choicesBefore = (route: ScenarioStep[], index: number) =>
  route.slice(0, index).filter((b) => b.choice).length;

/**
 * The beat a scenario is on, the learner's picks and its autoplay: the state behind
 * `ScenarioShell`. `routeFor` must be a stable function.
 */
export function useScenarioPlayback<B extends ScenarioStep>(
  routeFor: (picks: string[]) => B[]
): ScenarioPlayback<B> {
  const [picks, setPicks] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<StorySpeed>('normal');

  const route = useMemo(() => routeFor(picks), [routeFor, picks]);
  const beat = route[index];
  const last = route.length - 1;
  const atChoice = index === last && !!beat.choice;
  const atEnding = index === last && !beat.choice;

  /** Jump along the route; landing on or before a choice beat clears the picks from there on. */
  const select = useCallback(
    (target: number) => {
      const next = Math.min(last, Math.max(0, target));
      setIndex(next);
      setPicks((p) => {
        const keep = choicesBefore(route, next);
        return p.length > keep ? p.slice(0, keep) : p;
      });
    },
    [last, route]
  );

  const go = useCallback((delta: number) => select(index + delta), [select, index]);

  const choose = (optionId: string) => {
    setPlaying(false);
    setPicks((p) => [...p.slice(0, choicesBefore(route, index)), optionId]);
    setIndex(index + 1);
  };

  const restart = () => {
    setPlaying(false);
    setPicks([]);
    setIndex(0);
  };

  const backTo = (choiceIndex: number) => {
    setPlaying(false);
    if (choiceIndex >= 0) select(choiceIndex);
  };
  const madeBefore = route.slice(0, index);
  const tryOtherPath = () => backTo(madeBefore.map((b) => !!b.choice).lastIndexOf(true));
  const toFirstChoice = () => backTo(madeBefore.findIndex((b) => b.choice));

  const togglePlay = () => {
    if (!playing && atEnding) restart();
    setPlaying((p) => !p);
  };

  useEffect(() => {
    if (!playing) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => go(1), SPEED_MS[speed]);
    return () => window.clearTimeout(t);
  }, [playing, index, last, speed, go]);

  return {
    route,
    beat,
    index,
    last,
    atChoice,
    atEnding,
    choicesMade: choicesBefore(route, index),
    playing,
    speed,
    setSpeed,
    go,
    select,
    choose,
    restart,
    togglePlay,
    tryOtherPath,
    toFirstChoice,
  };
}

export default useScenarioPlayback;
