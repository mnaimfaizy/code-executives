import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CallStack from './CallStack';
import EventLoop from './EventLoop';
import MemoryLeaks from './MemoryLeaks';
import TaskQueues from './TaskQueues';
import WebAPIs from './WebAPIs';
import { playgroundHref } from '../../../playground/utils/playgroundLink';
import { getSectionPathByLabel } from '../../../../shared/constants/moduleNavigation';
import { STORY_BEATS as RECURSION_BEATS } from '../../utils/callStackRecursionStory';
import { STORY_BEATS as LISTENER_BEATS } from '../../utils/memoryLeaksListenerStory';
import {
  allQueueTypesSample,
  asyncAwaitOrderSample,
  betweenMacrotasksSample,
  clearedTimersSolutionSample,
  microtaskStarvationSample,
  nestedPromisesSample,
  promiseVsTimeoutSample,
  queueMicrotaskSample,
  sectionSamples,
  timerApisSample,
  type SectionSample,
} from '../../utils/sectionSamples';

const show = (section: React.ReactElement) => render(<MemoryRouter>{section}</MemoryRouter>);

/** The links a sample's code sits beside: none, or the one that opens that sample. */
const sampleLinks = (): HTMLElement[] =>
  screen
    .queryAllByRole('link', { name: /Try it in the Playground/ })
    // A story's own link is the story's, not a sample's
    .filter((link) => !/example=[a-z-]+-story(&|$)/.test(link.getAttribute('href')!));

function expectLinkTo(sample: SectionSample): void {
  const links = sampleLinks();
  expect(links).toHaveLength(1);
  expect(links[0]).toHaveAttribute(
    'href',
    playgroundHref({ example: sample.example, lens: sample.lens })
  );
  expect(links[0]).toHaveAttribute('target', '_blank');
  // The code the link opens is the code on the page beside it
  expect(
    screen.getAllByText((_, element) => element?.textContent === sample.code).length
  ).toBeGreaterThan(0);
  expect(links[0].closest('[data-testid="try-in-playground"]')).toHaveTextContent(sample.tryIt);
}

const choose = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('the JavaScript sections’ links into the Playground', () => {
  it('Call Stack & Execution links its story’s program, and no other sample', () => {
    show(<CallStack />);
    expect(sampleLinks()).toHaveLength(0);
    expect(screen.getByRole('link', { name: /Try it in the Playground/ })).toHaveAttribute(
      'href',
      playgroundHref({
        example: 'call-stack-recursion-story',
        lens: 'stack-heap',
        step: RECURSION_BEATS[0].playgroundStep,
      })
    );
  });

  it('Event Loop & Coordination links each of its four samples, one at a time', () => {
    show(<EventLoop />);
    expectLinkTo(promiseVsTimeoutSample);
    choose('Nested Promises');
    expectLinkTo(nestedPromisesSample);
    choose('async/await Order');
    expectLinkTo(asyncAwaitOrderSample);
    choose('queueMicrotask');
    expectLinkTo(queueMicrotaskSample);
  });

  it('Task Queues & Priority links the samples that run in the Playground, and not the rAF one', () => {
    show(<TaskQueues />);
    expectLinkTo(allQueueTypesSample);
    choose('Microtask Starvation');
    expectLinkTo(microtaskStarvationSample);
    choose('requestAnimationFrame');
    expect(sampleLinks()).toHaveLength(0);
    choose('Microtasks Between Macrotasks');
    expectLinkTo(betweenMacrotasksSample);
  });

  it('Web APIs & Platform links its timer sample only', () => {
    show(<WebAPIs />);
    expect(sampleLinks()).toHaveLength(0);
    choose('Timer APIs');
    expectLinkTo(timerApisSample);
    choose('DOM API');
    expect(sampleLinks()).toHaveLength(0);
    choose('File System (Node.js)');
    expect(sampleLinks()).toHaveLength(0);
  });

  it('Task Queues & Priority links to the story of where a callback is before a queue', () => {
    show(<TaskQueues />);
    expect(
      screen.getByRole('link', { name: /See the story on the Web APIs page/ })
    ).toHaveAttribute('href', getSectionPathByLabel('javascript', 'Web APIs & Platform'));
  });

  it('Web APIs & Platform tells that story, without a Playground link, between two of its parts', () => {
    const { container } = show(<WebAPIs />);
    const story = screen.getByLabelText(/^Where a callback waits story\./);
    expect(within(story).queryByRole('link')).not.toBeInTheDocument();
    const before = screen.getByRole('heading', { name: 'API Call Lifecycle' });
    const after = screen.getByRole('heading', { name: 'API Categories in Depth' });
    expect(before.compareDocumentPosition(story) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(story.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The tool it replaced drew on a canvas
    expect(container.querySelector('canvas')).toBeNull();
  });

  it('Memory Leaks links its story’s program, and the one solution that runs in the Playground', () => {
    show(<MemoryLeaks />);
    expect(screen.getAllByRole('link', { name: /Try it in the Playground/ })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Try it in the Playground/ })).toHaveAttribute(
      'href',
      playgroundHref({
        example: 'memory-leaks-listener-story',
        lens: 'stack-heap',
        step: LISTENER_BEATS[0].playgroundStep,
      })
    );
    expect(sampleLinks()).toHaveLength(0);
    choose('2. Detached DOM Nodes');
    expect(sampleLinks()).toHaveLength(0);
    choose('3. Timer and Interval Leaks');
    expectLinkTo(clearedTimersSolutionSample);
  });

  it('Memory Leaks steps through its three other examples', () => {
    show(<MemoryLeaks />);
    const step = (name: string) => screen.getByRole('button', { name });
    expect(
      screen.getAllByRole('button', { name: /^\d\. / }).map((button) => button.textContent)
    ).toEqual([
      '1. Global Variable Accumulation',
      '2. Detached DOM Nodes',
      '3. Timer and Interval Leaks',
    ]);
    expect(step('Previous')).toBeDisabled();
    expect(screen.getByText(/Accidental global variables/)).toBeInTheDocument();
    choose('Next');
    expect(screen.getByText(/Detached DOM node references/)).toBeInTheDocument();
    choose('Next');
    expect(screen.getByText(/Uncleaned timers and intervals/)).toBeInTheDocument();
    expect(step('Next')).toBeDisabled();
    choose('Previous');
    expect(screen.getByText(/Detached DOM node references/)).toBeInTheDocument();
    choose('Reset');
    expect(screen.getByText(/Accidental global variables/)).toBeInTheDocument();
    expect(step('Previous')).toBeDisabled();
  });

  it('Memory Leaks says a circular reference is not a leak by itself, and links to why', () => {
    const { container } = show(<MemoryLeaks />);
    const note = screen.getByTestId('circular-reference-note');
    expect(note).toHaveTextContent('A circular reference is not a leak by itself');
    expect(within(note).getByRole('link')).toHaveAttribute(
      'href',
      getSectionPathByLabel('javascript', 'Garbage Collection')
    );
    expect(container.textContent!.match(/circular/gi)).toHaveLength(1);
  });

  it('covers every sample', () => {
    expect(sectionSamples).toHaveLength(9);
  });
});
