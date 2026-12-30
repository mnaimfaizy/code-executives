import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { stubWebGL } from '../../test/webgl';

vi.mock('../utils/webgl', () => ({ canUseWebGL: () => true }));

import BranchPointersStory from '../../features/git/components/sections/BranchPointersStory';
import DoesEveryRequestReachTheDatabaseStory from '../../features/backend/components/sections/DoesEveryRequestReachTheDatabaseStory';
import EventLoopStory from '../../features/javascript/components/sections/EventLoopStory';
import GarbageCollectionStory from '../../features/javascript/components/sections/GarbageCollectionStory';
import GenerationalCollectionStory from '../../features/javascript/components/sections/GenerationalCollectionStory';
import HowManyPagesDoesItReadStory from '../../features/database/components/sections/HowManyPagesDoesItReadStory';
import ShipAFeatureScenario from '../../features/git/components/sections/ShipAFeatureScenario';
import StackHeapStory from '../../features/javascript/components/sections/StackHeapStory';
import TheNewsletterAtNoonScenario from '../../features/systemdesign/components/sections/TheNewsletterAtNoonScenario';
import WhichRowIsWhichStory from '../../features/react/components/sections/WhichRowIsWhichStory';

/*
 * What every section with a 3D view owes to someone who cannot see the drawing or use a mouse
 * (docs/3D-Visualization-Standard.md, "Without sight or a mouse"). A new one gets a line here.
 * The sections and their 3D renderers are the real ones, over a WebGL context that does nothing.
 * The Playground's lenses have the same checks in their own tests.
 */
const SECTIONS: [string, React.ComponentType][] = [
  ['Stack and heap', StackHeapStory],
  ['Event loop', EventLoopStory],
  ['Garbage collection', GarbageCollectionStory],
  ['Generational collection', GenerationalCollectionStory],
  ['Branch pointers', BranchPointersStory],
  ['Ship a feature', ShipAFeatureScenario],
  ['How many pages does it read', HowManyPagesDoesItReadStory],
  ['Does every request reach the database', DoesEveryRequestReachTheDatabaseStory],
  ['The newsletter at noon', TheNewsletterAtNoonScenario],
  ['Which row is which', WhichRowIsWhichStory],
];

describe.each(SECTIONS)('the 3D view of %s', (_name, Section) => {
  beforeEach(() => {
    window.localStorage.clear();
    // jsdom has no Fullscreen API, and without it neither view has the button
    Object.assign(document, { fullscreenEnabled: true });
    Object.assign(document.documentElement, { requestFullscreen: vi.fn() });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(document, 'fullscreenEnabled');
    Reflect.deleteProperty(document.documentElement, 'requestFullscreen');
  });

  const mount = () =>
    render(
      <MemoryRouter>
        <Section />
      </MemoryRouter>
    );
  const choose3D = async () => {
    fireEvent.click(screen.getByRole('radio', { name: '3D' }));
    return screen.findByRole('img', { name: /^3D view/ }, { timeout: 10_000 });
  };

  it('is named after the beat and described by its caption, on every beat', async () => {
    stubWebGL();
    const { container } = mount();
    const drawing = await choose3D();
    // The narration: the beat's title, and its caption in the first paragraph
    const narration = within(container).getByText(/^Beat 1\b/).parentElement!;
    const seen = new Set<string>();
    for (;;) {
      const caption = narration.querySelector('p')!.textContent!;
      expect(caption).not.toBe('');
      expect(drawing).toHaveAccessibleDescription(caption);
      expect(drawing.getAttribute('aria-label')).toContain(
        narration.querySelector('h3, h4')!.textContent
      );
      seen.add(caption);
      const next = screen.getByRole('button', { name: 'Next beat' });
      const options = container.querySelectorAll('[data-viz-choice]');
      if (options.length > 0) fireEvent.click(options[0]);
      else if (!next.hasAttribute('disabled')) fireEvent.click(next);
      else break;
    }
    expect(seen.size).toBeGreaterThan(5);
  }, 20_000);

  it('has the stops of the 2D view in the same order, with the toolbar at the drawing', async () => {
    const { container } = mount();
    const user = userEvent.setup({ delay: null });
    const stops = async () => {
      const found: string[] = [];
      (document.activeElement as HTMLElement).blur();
      for (;;) {
        await user.tab();
        const at = document.activeElement!;
        if (!container.contains(at)) return found;
        found.push(at.getAttribute('aria-label') ?? at.textContent!);
      }
    };
    const in2D = await stops();
    expect(in2D).toContain('Next beat');
    expect(in2D).toContain('Full screen');

    stubWebGL();
    await choose3D();
    const in3D = await stops();
    // Full screen is a tool of the toolbar in 3D, and a button after the others in 2D
    expect(in3D.filter((name) => name !== 'Zoom in')).toEqual(
      in2D.filter((name) => name !== 'Full screen')
    );
    expect(in3D.indexOf('Zoom in')).toBe(in3D.indexOf('Restart') - 1);

    const tools = within(screen.getByRole('toolbar', { name: 'Viewer controls' }));
    tools.getByRole('button', { name: 'Zoom in' }).focus();
    await user.keyboard('{End}');
    expect(tools.getByRole('button', { name: 'Full screen' })).toHaveFocus();
    await user.keyboard('{ArrowUp}{ArrowUp}{Enter}');
    expect(tools.getByRole('button', { name: 'Hold view' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  }, 20_000);
});
