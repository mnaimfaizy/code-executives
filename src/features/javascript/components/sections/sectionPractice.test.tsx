import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { MemoryRouter } from 'react-router-dom';
import JavaScriptPage from '../../JavaScriptPage';
import BigOPage from '../../../bigo/BigOPage';
import { exerciseCards } from '../../../playground/exercises/catalog';
import type { LearningModuleId } from '../../../../shared/constants/moduleNavigation';

/** Every section of a module that an exercise names: its address and its label */
const lessonsOf = (moduleId: LearningModuleId): [string, string][] => [
  ...new Map(
    exerciseCards()
      .flatMap((card) => card.lessons)
      .filter((lesson) => lesson.moduleId === moduleId)
      .map((lesson) => [lesson.href, lesson.section] as const)
  ),
];

/** The page at that address must end with exactly the exercises that name it. */
async function expectPractice(page: React.ReactElement, href: string): Promise<void> {
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[href]}>{page}</MemoryRouter>
    </HelmetProvider>
  );
  const practice = within(await screen.findByTestId('section-practice', {}, { timeout: 20_000 }));
  const expected = exerciseCards().filter((card) =>
    card.lessons.some((lesson) => lesson.href === href)
  );
  expect(practice.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
    expected.map((card) => card.href)
  );
}

describe('the sections that teach a JavaScript exercise', () => {
  it('are these five of the JavaScript module and these three of Big-O', () => {
    expect(lessonsOf('javascript').map(([, section]) => section)).toEqual([
      'Memory Heap & Objects',
      'Memory Leaks',
      'Web APIs & Platform',
      'Event Loop & Coordination',
      'Task Queues & Priority',
    ]);
    expect(lessonsOf('bigo').map(([, section]) => section)).toEqual([
      'Real-World Applications',
      'Common Complexities',
      'Algorithm Analysis',
    ]);
  });

  it.each(lessonsOf('javascript'))(
    '%s lists its exercises, each opening in the Playground',
    (href) => expectPractice(<JavaScriptPage />, href),
    30_000
  );

  it.each(lessonsOf('bigo'))(
    '%s lists its exercises, each opening in the Playground',
    (href) => expectPractice(<BigOPage />, href),
    30_000
  );
});
