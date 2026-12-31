import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PipelineViewer from './PipelineViewer';

describe('PipelineViewer', () => {
  it('counts every step in the total, so that it is never below the time of one step', () => {
    render(<PipelineViewer />);

    // 15 + 5 + 8 + 45
    expect(screen.getByText('Total Duration').previousElementSibling).toHaveTextContent('73ms');
    expect(screen.getByText('Handler Time').previousElementSibling).toHaveTextContent('45ms');
  });
});
