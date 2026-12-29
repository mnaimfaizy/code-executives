import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import ParserAST from './ParserAST';

describe('Parser & AST Generation section', () => {
  it('keeps its explanation and shows the story after it', () => {
    render(<ParserAST />);
    for (const name of ['Role in JavaScript Engine', 'Parsing Process'])
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    const insight = screen.getByText(/Key Insight/);
    const story = screen.getByLabelText(/From tokens to a tree story/);
    expect(insight.compareDocumentPosition(story) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('no longer has the interactive parser tool', () => {
    render(<ParserAST />);
    expect(screen.queryByText('2D Visualization: Parser & AST')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
