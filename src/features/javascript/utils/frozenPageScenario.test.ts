import { describe, expect, it } from 'vitest';
import {
  CODE_NOTE,
  PAUSE_LINE,
  SCENARIO,
  SCENARIO_PATHS,
  codeFor,
  focusKeys,
  getPath,
  getTranscript,
  isFocused,
  nextToRun,
  queued,
  ranBefore,
  routeFor,
  running,
  runningEntry,
  screenIsBehind,
  timeToSeconds,
  type CodeVersion,
  type ScenarioBeat,
} from './frozenPageScenario';
import { moduleNavigationSections } from '../../../shared/constants/moduleNavigation';

const allBeats = SCENARIO_PATHS.flatMap((p) => p.beats);
const beat = (id: string) => allBeats.find((b) => b.id === id)!;
const words = (text: string) => text.trim().split(/\s+/).length;
const ids = (items: { id: string }[]) => items.map((i) => i.id);
const slots = (b: ScenarioBeat) =>
  Object.fromEntries((b.frames[0]?.slots ?? []).map((s) => [s.name, s.value]));

const PICKS = ['await-null', 'set-timeout'];
const routes = PICKS.map((pick) => ({ pick, route: routeFor([pick]) }));

describe('frozen-page scenario shape', () => {
  it('has the approved paths and beat counts', () => {
    expect(SCENARIO.id).toBe('frozen-page');
    expect(SCENARIO_PATHS.map((p) => [p.id, p.beats.length])).toEqual([
      ['main', 7],
      ['await-null', 5],
      ['set-timeout', 5],
    ]);
    expect(new Set(ids(allBeats)).size).toBe(17);
  });

  it('has one choice, on the last beat of main, whose options lead to the two endings', () => {
    expect(ids(allBeats.filter((b) => b.choice))).toEqual(['split-the-work']);
    const last = SCENARIO_PATHS[0].beats[6];
    expect(ids(last.choice!.options)).toEqual(PICKS);
    for (const option of last.choice!.options) {
      const path = getPath(option.path)!;
      expect(path.from).toEqual({ beat: last.id, option: option.id });
      expect(path.beats[path.beats.length - 1].outcome).toBeTruthy();
    }
    expect(allBeats.filter((b) => b.outcome)).toHaveLength(2);
  });

  it('marks an ending as wrong when the results still arrive after the click on Cancel, and only then', () => {
    for (const b of allBeats)
      expect(Boolean(b.outcomeWrong), b.id).toBe(Boolean(b.outcome) && b.page.results > 0);
    expect(ids(allBeats.filter((b) => b.outcomeWrong))).toEqual(['null-too-late']);
  });

  it('routes picks to beats and stops at the open choice', () => {
    expect(routeFor([])).toHaveLength(7);
    expect(routeFor(['nope'])).toHaveLength(7);
    for (const { route } of routes) expect(route).toHaveLength(12);
  });

  it('keeps titles, captions and code within their limits', () => {
    for (const b of allBeats) {
      expect(words(b.title), b.id).toBeLessThanOrEqual(8);
      expect(words(b.caption), b.id).toBeLessThanOrEqual(60);
      for (const text of [b.caption, b.outcome ?? '', CODE_NOTE])
        expect((text.match(/`/g) ?? []).length % 2, b.id).toBe(0);
    }
  });

  it('names sections of the JavaScript module as its concepts', () => {
    const labels = moduleNavigationSections['/javascript'].flatMap((item) => [
      item.label,
      ...(item.subItems ?? []).map((sub) => sub.label),
    ]);
    for (const concept of SCENARIO.concepts) expect(labels).toContain(concept);
  });

  it('logs each command as an entry of its own, and an action with what it showed', () => {
    const log = getTranscript(routeFor(['await-null']), 7);
    expect(log).toHaveLength(9);
    expect(log.slice(-2).map((e) => e.command)).toEqual([
      'git commit -am "Pause with await null"',
      'git push',
    ]);
    expect(log[1]).toMatchObject({ command: 'gh pr create --fill', output: /pull\/12$/ });
    expect(log[5]).toMatchObject({ actor: 'you', output: /^Alex: Cancel does nothing/ });
    for (const entry of getTranscript(routeFor(['set-timeout'])))
      expect(entry.command ?? entry.action, entry.beat).toBeTruthy();
  });
});

describe.each(routes)('route main + $pick', ({ route }) => {
  it('never goes back in time, and focuses only what its beat has', () => {
    route.forEach((b, i) => {
      if (i > 0)
        expect(timeToSeconds(b.time)).toBeGreaterThanOrEqual(timeToSeconds(route[i - 1].time));
      expect(ids(SCENARIO.cast)).toContain(b.actor);
      expect(b.focus.length, b.id).toBeGreaterThan(0);
      for (const key of b.focus) expect(focusKeys(b), `${b.id}: ${key}`).toContain(key);
    });
  });

  it('draws the tab of whoever acts, and runs nothing in yours', () => {
    for (const b of route) {
      expect(b.page.owner, b.id).toBe(b.actor);
      if (b.page.owner === 'you') {
        expect(b.frames, b.id).toEqual([]);
        expect(queued(b), b.id).toEqual([]);
        expect(b.timers, b.id).toEqual([]);
      }
    }
  });

  it('keeps every id in one region and at most one entry in each queue', () => {
    for (const b of route) {
      const all = ids([...b.frames, ...b.microtasks, ...b.tasks, ...b.timers]);
      expect(new Set(all).size, b.id).toBe(all.length);
      for (const region of [b.microtasks, b.tasks, b.timers])
        expect(region.length, b.id).toBeLessThanOrEqual(1);
      expect(b.objects).toEqual([]);
      expect(b.waiting).toBeUndefined();
    }
  });

  it('shows Ready with Searching… set but not drawn while work holds the page', () => {
    for (const b of route) {
      if (b.page.message === 'Ready' && (b.frames.length > 0 || queued(b).length > 0))
        expect(b.page.unpainted, b.id).toBe('Searching…');
    }
  });

  it('has cancelled true only once cancel() has started', () => {
    for (const b of route)
      expect(b.cancelled, b.id).toBe(
        b.frames.some((f) => f.id === 'cancel') || b.ran.some((r) => r.id === 'cancel')
      );
  });

  it('marks a running line exactly while code runs, and the line fits the frame', () => {
    for (const b of route) {
      const line = codeFor(b.code.version).split('\n')[(b.code.line ?? 0) - 1];
      if (running(b) === 'scoreProduct') expect(line, b.id).toContain('scoreProduct(');
      else if (running(b) === 'cancel') expect(line, b.id).toContain("'Cancelled'");
      else expect(b.code.line, b.id).toBeUndefined();
    }
  });
});

describe('route main + await-null', () => {
  const route = routeFor(['await-null']);

  it('aha: the click was kept, and ran after the search', () => {
    const waits = beat('cancel-waits');
    expect(queued(waits)).toEqual(['cancel-click']);
    expect(waits.cancelled).toBe(false);
    expect(nextToRun(waits)).toBe('scoreProduct');

    const late = beat('too-late');
    expect(ranBefore(late, 'search', 'cancel')).toBe(true);
    expect(ranBefore(late, 'cancel', 'search')).toBe(false);
    expect(queued(late)).toEqual([]);
    expect(late.page.results).toBe(20);
    expect(late.cancelled).toBe(true);
  });

  it('aha: after an await the next piece still goes before the click', () => {
    const b = beat('null-next-piece-first');
    expect(b.frames).toEqual([]);
    expect(nextToRun(b)).toBe('search');
    expect(ids(b.tasks)).toEqual(['cancel-click']);
  });

  it('never draws Searching…, and ends with the results and Cancelled', () => {
    const from = route.findIndex((b) => b.id === 'null-search');
    for (const b of route.slice(from, from + 3)) expect(screenIsBehind(b), b.id).toBe(true);
    for (const b of route) expect(b.page.message, b.id).not.toBe('Searching…');
    const end = route[route.length - 1];
    expect(end.page.results).toBe(20);
    expect(ids(end.ran)).toEqual(['search', 'cancel']);
  });
});

describe('route main + set-timeout', () => {
  const route = routeFor(['set-timeout']);

  it('aha: a click runs between two pieces, while the timer still counts', () => {
    const b = beat('timer-click-runs');
    expect(b.microtasks).toEqual([]);
    expect(running(b)).toBe('cancel');
    expect(ids(b.timers)).toEqual(['resolve']);
  });

  it('draws Searching… between the pieces and ends without results', () => {
    const from = route.findIndex((b) => b.id === 'timer-search');
    for (const b of route.slice(from, from + 3)) expect(b.page.message, b.id).toBe('Searching…');
    expect(slots(beat('timer-cancel-queued')).scored).toBe('3,170 products');
    const end = route[route.length - 1];
    expect(end.page.results).toBe(0);
    expect(ids(end.ran)).toEqual(['search', 'cancel', 'stop']);
  });
});

describe('helpers', () => {
  it('names what the stack runs, and the queue it came from', () => {
    const tag = (id: string) => {
      const entry = runningEntry(beat(id));
      return entry && [entry.frameId, entry.from, entry.entry.source];
    };
    const click = 'user interaction';
    expect(tag('one-long-task')).toEqual(['search', 'tasks', click]);
    expect(tag('cancel-waits')).toEqual(['search', 'tasks', click]);
    expect(tag('null-search')).toEqual(['search', 'tasks', click]);
    expect(tag('timer-click-runs')).toEqual(['cancel', 'tasks', click]);
    expect(tag('null-cancel-waits')).toEqual(['search', 'microtasks', 'await']);
    expect(tag('timer-cancel-queued')).toEqual(['search', 'microtasks', 'await']);
    for (const b of allBeats) expect(!!tag(b.id), b.id).toBe(b.frames.length > 0);
  });

  it('gives no next task when the browser would choose', () => {
    const b = beat('null-next-piece-first');
    const other = { ...b.tasks[0], id: 'other' };
    expect(nextToRun({ ...b, microtasks: [] })).toBe('cancel-click');
    expect(nextToRun({ ...b, microtasks: [], tasks: [...b.tasks, other] })).toBeUndefined();
    expect(nextToRun(beat('timer-search'))).toBeUndefined();
    expect(ranBefore(beat('small-list'), 'search', 'cancel')).toBe(false);
    expect(isFocused(b, 'search')).toBe(true);
    expect(isFocused(b, 'cancelled')).toBe(false);
  });
});

describe('the code itself', () => {
  const lines = (version: CodeVersion) => codeFor(version).split('\n');

  it('has at most 20 lines, and the versions with pieces differ on the pause only', () => {
    expect(lines('loop')).toHaveLength(18);
    const split = lines('split');
    expect(split[PAUSE_LINE - 1]).toContain('// a pause goes here');
    for (const version of ['await-null', 'set-timeout'] as const) {
      expect(lines(version)).toHaveLength(20);
      const differ = lines(version).flatMap((l, i) => (l === split[i] ? [] : [i + 1]));
      expect(differ).toEqual([PAUSE_LINE]);
    }
  });

  /** Runs a listing with stub elements, a click on Cancel queued before the search starts. */
  async function run(version: CodeVersion) {
    const texts: string[] = [];
    const message = {
      set textContent(text: string) {
        texts.push(text);
      },
    };
    const button = () => {
      let onClick = () => {};
      return {
        addEventListener: (_: string, listener: () => void) => (onClick = listener),
        click: () => onClick(),
      };
    };
    const [searchButton, cancelButton] = [button(), button()];
    let scoredCount = 0;
    const page = {
      message,
      searchButton,
      cancelButton,
      field: { value: 'wirless' },
      products: Array.from({ length: 1000 }, (_, i) => i),
      scoreProduct: () => ++scoredCount,
      showBest: () => (message.textContent = 'Best 20'),
    };
    // The listing is this repository's own text, run as the page would run it.
    new Function(...Object.keys(page), codeFor(version))(...Object.values(page));

    setTimeout(cancelButton.click, 0);
    searchButton.click();
    // Longer than the ten 0 ms timers a full search of 1,000 products would take.
    await new Promise((resolve) => setTimeout(resolve, 100));
    return { texts, scoredCount };
  }

  it.each(['loop', 'await-null'] as const)('%s cancels only after the search', async (version) => {
    const { texts, scoredCount } = await run(version);
    expect(texts).toEqual(['Searching…', 'Best 20', 'Cancelled']);
    expect(scoredCount).toBe(1000);
  });

  it('set-timeout lets the click in, and stops', async () => {
    const { texts, scoredCount } = await run('set-timeout');
    expect(texts).toEqual(['Searching…', 'Cancelled']);
    expect(scoredCount).toBeLessThan(1000);
  });
});
