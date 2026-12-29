import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import CommonComplexities from './CommonComplexities';

describe('the Common Complexities page', () => {
  it('has the story below the title and above the class buttons', () => {
    render(<CommonComplexities />);
    const order = [
      screen.getByRole('heading', { name: 'Common Complexity Classes' }),
      screen.getByLabelText(/^Only one loop story\./),
      screen.getByRole('heading', { name: 'Choose a Complexity Class' }),
    ];
    order.slice(1).forEach((element, i) => {
      const follows = order[i].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING;
      expect(follows, `${i}`).toBeTruthy();
    });
  });

  it('keeps the comparison and the example of each class, without the two old cards', () => {
    render(<CommonComplexities />);
    for (const [bigO, example] of [
      ['O(1)', 'Array access by index: arr[5]'],
      ['O(2^n)', 'Trying every subset of n items'],
    ]) {
      fireEvent.click(
        screen.getAllByRole('button').find((button) => button.textContent!.includes(bigO))!
      );
      expect(screen.getByText(example)).toBeVisible();
      expect(screen.queryByRole('heading', { name: 'Visualization' })).toBeNull();
      expect(screen.queryByRole('heading', { name: 'Interactive Demo' })).toBeNull();
    }
  });

  it('still drives the growth rates with the slider', () => {
    render(<CommonComplexities />);
    expect(screen.getByText('The growth rates below use this size.')).toBeVisible();
    expect(screen.getByText('1,024')).toBeVisible();
    fireEvent.change(screen.getByRole('slider'), { target: { value: 100 } });
    expect(screen.getByRole('heading', { name: 'Growth Rates (n = 100)' })).toBeVisible();
    expect(screen.getByText('more than 10³⁰')).toBeVisible();
    expect(screen.getByText('700')).toBeVisible();
  });
});
