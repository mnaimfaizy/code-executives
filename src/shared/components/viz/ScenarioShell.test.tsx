import React, { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useStoryViewer } from '../../hooks';
import type { TranscriptEntry } from './ScenarioPanels';
import ScenarioShell, { type ScenarioShellProps } from './ScenarioShell';
import { STORY_PHONE_BLEED } from './storyLayout';
import { useScenarioPlayback, type ScenarioStep } from './useScenarioPlayback';

/** main (2 beats) → `a` (1 beat, then a second choice) → `a1` or `a2`; or → `b`. */
const step = (id: string, more: Partial<ScenarioStep> = {}): ScenarioStep => ({
  id,
  title: `Title ${id}`,
  caption: `Caption ${id} with \`code\``,
  actor: 'w1',
  time: '10:00',
  ...more,
});
const choice = (...ids: string[]) => ({
  question: 'Which one?',
  options: ids.map((id) => ({ id, label: `\`Option\` ${id}` })),
});
const PATHS: Record<string, ScenarioStep[]> = {
  main: [step('m1'), step('m2', { choice: choice('a', 'b') })],
  a: [step('a0', { choice: choice('a1', 'a2') })],
  a1: [step('a1', { outcome: 'Ending a1' })],
  a2: [step('a2', { outcome: 'Ending a2', outcomeWrong: true })],
  b: [step('b', { actor: 'w2', outcome: 'Ending b', outcomeWrong: 'still too late' })],
};
const routeFor = (picks: string[]) => [...PATHS.main, ...picks.flatMap((p) => PATHS[p] ?? [])];

/** Two entries for beat m2, as in a scenario where two workers act on one beat. */
const entriesOf = (id: string): TranscriptEntry[] =>
  id === 'm2'
    ? [
        { beat: id, actor: 'w1', time: '10:00', command: 'UPDATE one', output: 'UPDATE 1' },
        { beat: id, actor: 'w2', time: '10:00', action: 'Reply to the waiting UPDATE' },
      ]
    : [{ beat: id, actor: 'w1', time: '10:00', command: `run ${id}` }];

const Scenario: React.FC<Partial<ScenarioShellProps>> = (props) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const playback = useScenarioPlayback(routeFor);
  const viewer = useStoryViewer({ rootRef, is3D: false, step: playback.go });
  return (
    <ScenarioShell
      playback={playback}
      viewer={viewer}
      rootRef={rootRef}
      title="Toy"
      intro="An intro"
      cast={[
        { id: 'w1', name: 'Worker 1', role: 'process', copy: 'one process' },
        { id: 'w2', name: 'Worker 2', role: 'process', copy: 'another process' },
      ]}
      castStyles={{ w1: { on: 'on-1', off: 'off-1' }, w2: { on: 'on-2', off: 'off-2' } }}
      transcript={playback.route
        .slice(0, playback.index + 1)
        .flatMap((b: ScenarioStep) => entriesOf(b.id))}
      accent="indigo"
      {...props}
    >
      <div data-testid="picture">{playback.beat.id}</div>
    </ScenarioShell>
  );
};

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const picture = () => screen.getByTestId('picture').textContent;
const strip = () => screen.getByTestId('route-strip').querySelectorAll('button');
const entries = () =>
  within(screen.getByRole('list', { name: 'Transcript' })).getAllByRole('listitem');

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('ScenarioShell', () => {
  it('puts the code under everything else, and draws nothing without any', () => {
    const { container, rerender } = render(<Scenario />);
    expect(container.querySelector('.order-3')).toBeNull();
    rerender(<Scenario code={<pre>let a = 1;</pre>} />);
    const code = screen.getByText('let a = 1;');
    const controls = screen.getByTestId('route-strip');
    expect(controls.compareDocumentPosition(code)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('frames the picture with title, cast and controls, full width on a phone', () => {
    render(<Scenario headerAside={<span>aside</span>} />);
    const section = screen.getByLabelText(
      'Toy scenario. Use the left and right arrow keys to step.'
    );
    expect(section.className).toContain(STORY_PHONE_BLEED);
    expect(screen.getByRole('heading', { name: 'Toy' })).toBeInTheDocument();
    expect(screen.getByText('An intro')).toBeInTheDocument();
    expect(screen.getByText('aside')).toBeInTheDocument();
    const cast = screen.getByLabelText('Cast');
    expect(within(cast).getByText('Worker 1')).toHaveClass('on-1');
    expect(within(cast).getByText('Worker 2')).toHaveClass('off-2');
    expect(picture()).toBe('m1');
  });

  it('draws code in captions and option labels', () => {
    render(<Scenario />);
    expect(screen.getByText(/^Caption m1/)).toHaveTextContent('Caption m1 with code');
    click('Next beat');
    const option = screen.getByRole('button', { name: 'Option a' });
    expect(within(option).getByText('Option').tagName).toBe('CODE');
  });

  it('stops at each choice, and goes back to the last or the first one', () => {
    render(<Scenario />);
    fireEvent.keyDown(screen.getByLabelText(/^Toy scenario/), { key: 'ArrowRight' });
    expect(picture()).toBe('m2');
    expect(screen.getByRole('button', { name: 'Next beat' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();

    click('Option a');
    expect(picture()).toBe('a0');
    click('Option a1');
    expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent('Ending a1');
    expect(strip()).toHaveLength(4);

    click('Try the other path');
    expect(picture()).toBe('a0');
    expect(strip()).toHaveLength(3);
    click('Option a2');
    click('Go back to the first choice');
    expect(picture()).toBe('m2');
    expect(strip()).toHaveLength(2);

    click('Option b');
    expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent('Ending b');
    // One choice on this route, so "the other path" already is the first choice.
    expect(screen.queryByRole('button', { name: 'Go back to the first choice' })).toBeNull();
  });

  it('says when an ending has a wrong result, in words and with an icon too', () => {
    render(<Scenario />);
    click('Next beat');
    click('Option a');
    click('Option a1');
    const outcome = () => screen.getByRole('group', { name: 'Outcome' });
    expect(outcome()).not.toHaveTextContent('wrong');
    expect(outcome().className).toContain('emerald');

    click('Try the other path');
    click('Option a2');
    expect(outcome()).toHaveTextContent('Outcome: the result is wrong');
    expect(outcome().querySelector('svg.lucide-triangle-alert')).not.toBeNull();
    expect(outcome().outerHTML).not.toContain('emerald');
  });

  it('shows the words that an ending gives for what is wrong', () => {
    render(<Scenario />);
    click('Next beat');
    click('Option b');
    expect(screen.getByText('Outcome: still too late')).toBeInTheDocument();
  });

  it('plays up to a choice and pauses there', () => {
    vi.useFakeTimers();
    render(<Scenario />);
    click('Play');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(picture()).toBe('m2');
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  });

  it('marks every entry of the current beat, and scrolls to the first when they are high', () => {
    render(<Scenario />);
    const list = screen.getByRole('list', { name: 'Transcript' });
    vi.spyOn(list, 'clientHeight', 'get').mockReturnValue(288);
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement
    ) {
      return 300 * [...(this.parentElement?.children ?? [])].indexOf(this);
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(290);
    click('Next beat');
    expect(entries().map((e) => e.getAttribute('aria-current'))).toEqual([null, 'step', 'step']);
    expect(entries()[2]).toHaveTextContent('Worker 2');
    expect(list.scrollTop).toBe(292);
  });

  it('puts a shell prompt before a command, or none', () => {
    const { unmount } = render(<Scenario />);
    expect(entries()[0]).toHaveTextContent('$ run m1');
    unmount();
    render(<Scenario prompt="" />);
    expect(entries()[0]).not.toHaveTextContent('$');
  });

  it('makes option buttons 44px high unless asked not to', () => {
    const { unmount } = render(<Scenario />);
    click('Next beat');
    expect(screen.getByRole('button', { name: 'Option a' })).toHaveClass('min-h-11');
    unmount();
    render(<Scenario compactOptions />);
    click('Next beat');
    expect(screen.getByRole('button', { name: 'Option a' })).not.toHaveClass('min-h-11');
  });
});
