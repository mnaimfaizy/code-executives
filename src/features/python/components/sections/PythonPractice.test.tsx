import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PythonPage from '../../PythonPage';
import { exerciseCards } from '../../../playground/exercises/catalog';

/** Every section of the Python module that an exercise names, by its address */
const lessons = [
  ...new Map(
    exerciseCards()
      .flatMap((card) => card.lessons)
      .filter((lesson) => lesson.moduleId === 'python')
      .map((lesson) => [lesson.href, lesson.section] as const)
  ),
];

describe('the Python sections that teach an exercise', () => {
  it('are these four', () => {
    expect(lessons.map(([, section]) => section)).toEqual([
      'Core Data Structures',
      'Comprehensions',
      'Error Handling',
      'OOP',
    ]);
  });

  it.each(lessons)('%s ends with its exercises, each opening in the Playground', (href) => {
    render(
      <MemoryRouter initialEntries={[href]}>
        <PythonPage />
      </MemoryRouter>
    );
    const practice = within(screen.getByTestId('section-practice'));
    const expected = exerciseCards().filter((card) =>
      card.lessons.some((lesson) => lesson.href === href)
    );
    expect(practice.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
      expected.map((card) => card.href)
    );
  });
});
