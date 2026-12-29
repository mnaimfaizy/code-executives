import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FrozenPageScenario from './FrozenPageScenario';
import Visualization from './Visualization';
import FrozenPage2D from '../visualizations/2d/FrozenPage2D';
import { PICTURE_GAP, RESULT_ROWS, pageGeometry } from '../visualizations/2d/frozenPageGeometry';
import { SCENARIO_PATHS, routeFor, type ScenarioBeat } from '../../utils/frozenPageScenario';
import { extentOf } from '../../../../shared/components/viz/eventloop/layout';
import { eventLoopDrawing } from '../../../../shared/components/viz/eventloop/eventLoopGeometry';
import { labelPx } from '../../../../shared/components/viz/storyLayout';

const beats = SCENARIO_PATHS.flatMap((p) => p.beats);
const beat = (id: string) => beats.find((b) => b.id === id)!;
const MAIN = routeFor([]);

const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const steps = (n: number) => {
  for (let i = 0; i < n; i++) next();
};
const choice = (id: string) =>
  document.querySelector<HTMLButtonElement>(`[data-viz-choice="${id}"]`)!;
const codeLine = (n: number) => screen.getByLabelText('Story code').children[n - 1] as HTMLElement;
const pagePicture = () => screen.getByRole('img', { name: /^The page in / });

const originalMatchMedia = window.matchMedia;
afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

describe('FrozenPageScenario', () => {
  it('walks to the choice, down one path to its outcome, and back to the other', () => {
    render(<FrozenPageScenario />);
    expect(screen.queryByRole('radio')).toBeNull();
    steps(MAIN.length - 1);
    expect(screen.getByRole('button', { name: 'Next beat' })).toBeDisabled();
    expect(screen.getByRole('group', { name: 'Choice point' })).toHaveTextContent(
      'What goes between the pieces?'
    );
    // At least 44px high, one above the other
    for (const id of ['await-null', 'set-timeout']) expect(choice(id)).toHaveClass('min-h-11');

    fireEvent.click(choice('await-null'));
    expect(screen.getByRole('heading', { name: 'You add await null' })).toBeInTheDocument();
    steps(4);
    expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent(
      /Cancel still came too late/
    );
    expect(screen.getByText('Outcome: Cancel is still too late')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Outcome' }).outerHTML).not.toContain('emerald');

    fireEvent.click(screen.getByRole('button', { name: /Try the other path/ }));
    fireEvent.click(choice('set-timeout'));
    steps(4);
    expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent(
      /scheduler\.yield\(\)/
    );
    expect(screen.getByText('Outcome')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Outcome' }).className).toContain('emerald');
    expect(screen.getByTestId('has-run')).toHaveTextContent(
      'Has run: pieces 1 to 32, then cancel(), then search() stops'
    );
  });

  it('shows the running line, or says that no code runs, beside the value on line 1', () => {
    render(<FrozenPageScenario />);
    expect(screen.getByTestId('idle-note')).toHaveTextContent('No code is running.');
    expect(within(codeLine(1)).getByTestId('cancelled-now')).toHaveTextContent('now: false');

    steps(2);
    expect(codeLine(9)).toHaveAttribute('aria-current', 'step');
    expect(screen.getByTestId('idle-note')).toBeEmptyDOMElement();
    expect(screen.getByTestId('has-run')).toHaveTextContent('Has run: nothing yet');

    steps(2);
    expect(screen.getByTestId('cancelled-now')).toHaveTextContent('now: true');
    expect(document.querySelector('pre [aria-current]')).toBeNull();
  });

  it('marks the open place in the draft without running it', () => {
    render(<FrozenPageScenario />);
    steps(MAIN.length - 1);
    expect(codeLine(10)).toHaveTextContent('// a pause goes here');
    expect(codeLine(10)).toHaveAttribute('data-marked');
    expect(codeLine(10)).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('idle-note')).toHaveTextContent('No code is running.');
  });

  it('names whose tab is drawn, in the picture and in the cast', () => {
    render(<FrozenPageScenario />);
    expect(pagePicture()).toHaveTextContent('Your browser');
    steps(2);
    expect(pagePicture()).toHaveTextContent("Alex's browser");
    const cast = screen.getByLabelText('Cast');
    expect(within(cast).getByText('Alex')).toHaveAttribute('aria-current', 'true');
  });
});

describe('the drawing of the page', () => {
  const draw = (b: ScenarioBeat) => render(<FrozenPage2D beat={b} />).container;

  it('shows only what the browser has drawn, and says what it has not', () => {
    const behind = draw(beat('cancel-waits'));
    expect(behind.querySelector('[data-viz-message]')).toHaveTextContent('Ready');
    expect(behind.querySelector('[data-viz-unpainted]')).toHaveTextContent(
      'set by the code, not drawn yet: Searching…'
    );
    expect(behind.querySelector('[data-viz-results]')).toHaveTextContent('no results');
    expect(behind.querySelectorAll('[data-viz-result]')).toHaveLength(0);
  });

  it('draws 20 bars for 20 results', () => {
    const late = draw(beat('too-late'));
    expect(late.querySelector('[data-viz-message]')).toHaveTextContent('Cancelled');
    expect(late.querySelector('[data-viz-unpainted]')).toBeNull();
    expect(late.querySelector('[data-viz-results]')).toHaveTextContent('20 results');
    expect(late.querySelectorAll('[data-viz-result]')).toHaveLength(RESULT_ROWS);
  });

  it('has nothing to press or reach with the keyboard', () => {
    const container = draw(beat('small-list'));
    expect(container.querySelector('button, input, a, [tabindex]')).toBeNull();
  });

  it('tags a frame with where its work came from', () => {
    const tag = (id: string) => draw(beat(id)).querySelector('[data-viz-running]')?.textContent;
    expect(tag('one-long-task')).toContain('TASK');
    expect(tag('one-long-task')).not.toContain('MICROTASK');
    expect(tag('null-cancel-waits')).toContain('MICROTASK');
    expect(tag('timer-click-runs')).not.toContain('MICROTASK');
  });

  it.each([
    ['landscape', 818, 150, 496],
    ['portrait', 444, 190, 582],
  ] as const)('keeps its %s size on every beat, within its limits', (o, width, pageH, both) => {
    const page = pageGeometry(o);
    const extent = extentOf(beats);
    expect(page.width).toBe(width);
    expect(page.height).toBeLessThanOrEqual(pageH);
    for (const b of beats) {
      const loop = eventLoopDrawing(b, extent, o);
      expect(loop.width).toBe(width);
      expect(page.height + PICTURE_GAP + loop.height, b.id).toBeLessThanOrEqual(both);
    }
    for (const { x, y, w, h } of [
      page.field,
      page.search,
      page.cancel,
      page.results,
      ...page.bars,
    ]) {
      expect(x).toBeGreaterThanOrEqual(page.panel.x);
      expect(x + w).toBeLessThanOrEqual(page.panel.x + page.panel.w);
      expect(y + h).toBeLessThanOrEqual(page.panel.y + page.panel.h);
    }
  });

  it('has readable labels on a desktop and on a phone', () => {
    expect(labelPx(1280, { view: pageGeometry('landscape'), inset: 18 })).toBeGreaterThanOrEqual(
      10
    );
    expect(labelPx(390, { view: pageGeometry('portrait'), inset: 2 })).toBeGreaterThanOrEqual(10);
    expect(labelPx(360, { view: pageGeometry('portrait'), inset: 2 })).toBeGreaterThanOrEqual(9);
  });

  it('does not fade between tabs when motion is reduced', () => {
    window.matchMedia = vi.fn(
      (query: string) =>
        ({
          matches: query.includes('prefers-reduced-motion'),
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList
    );
    expect(draw(beat('small-list')).querySelector('.fp-enter')).toBeNull();
  });
});

describe('the JavaScript Visualization page', () => {
  const renderAt = (search: string) =>
    render(
      <MemoryRouter initialEntries={[`/javascript?section=Visualization${search}`]}>
        <Visualization />
      </MemoryRouter>
    );

  it('opens the scenario from its address, above the older visualizations', () => {
    renderAt('&scenario=frozen-page');
    expect(screen.getByRole('heading', { name: 'Why Cancel comes too late' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /All scenarios/ })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'JavaScript Visualization Gallery' })
    ).toBeInTheDocument();
  });

  it('shows the gallery for an unknown scenario, and the older visualizations still work', () => {
    renderAt('&scenario=nope');
    expect(document.querySelector('[data-scenario-card="frozen-page"]')).toHaveTextContent(
      '1 choice point'
    );
    fireEvent.click(screen.getAllByRole('button', { name: /Event Loop/ })[0]);
    expect(screen.getByText('Step 1 / 5')).toBeInTheDocument();
    expect(screen.getAllByText('Sync Execution').length).toBeGreaterThan(0);
  });
});
