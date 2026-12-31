import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { learningModuleConfigs } from '../shared/constants/moduleNavigation';
import About from './About';

describe('About', () => {
  it('links to every module', () => {
    render(
      <MemoryRouter>
        <About />
      </MemoryRouter>
    );

    for (const { title, path } of Object.values(learningModuleConfigs)) {
      expect(screen.getByRole('link', { name: title })).toHaveAttribute('href', path);
    }
  });
});
