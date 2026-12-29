import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WhereACallbackWaitsStory from './WhereACallbackWaitsStory';
import { STORY_BEATS } from '../../utils/whereACallbackWaitsStory';

const next = () => screen.getByRole('button', { name: 'Next beat' });
const consoleLines = () =>
  within(screen.getByRole('list', { name: 'Console output so far' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent!.replace(' (printed on this beat)', ''));

describe('WhereACallbackWaitsStory', () => {
  it('steps forward and back, with buttons and arrow keys, and stops at the ends', async () => {
    const user = userEvent.setup();
    render(<WhereACallbackWaitsStory />);
    expect(screen.getByText('Beat 1 / 12')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous beat' })).toBeDisabled();

    await user.click(next());
    expect(screen.getByRole('heading', { name: 'The browser keeps a timer' })).toBeInTheDocument();
    screen.getByLabelText(/^Where a callback waits story/).focus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText('Beat 1 / 12')).toBeInTheDocument();

    await user.keyboard('{ArrowRight}'.repeat(STORY_BEATS.length + 2));
    expect(screen.getByText('Beat 12 / 12')).toBeInTheDocument();
    expect(next()).toBeDisabled();
  });

  it('is 2D only, and says so by offering no toggle', () => {
    render(<WhereACallbackWaitsStory />);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('shows the line, the Console and whether any code runs, beat by beat', async () => {
    const user = userEvent.setup();
    render(<WhereACallbackWaitsStory />);
    const line = () => screen.getByLabelText('Story code').querySelector('[aria-current]')!;
    const note = () => screen.getByTestId('idle-note').textContent;

    expect(line()).toHaveTextContent('document.querySelector');
    expect(note()).toBe('');
    expect(screen.getByText('Nothing printed yet.')).toBeInTheDocument();

    for (let i = 1; i < 5; i++) await user.click(next());
    expect(consoleLines()).toEqual(['script end']);
    expect(note()).toBe('No code is running. The script has ended.');

    for (let i = 5; i < 8; i++) await user.click(next());
    expect(line()).toHaveTextContent('fetch(');
    expect(note()).toBe('No code is running. Line 6 asked for this.');
    expect(consoleLines()).toEqual(['script end', 'timeout']);

    for (let i = 8; i < 12; i++) await user.click(next());
    expect(consoleLines()).toEqual(['script end', 'timeout', 'response', 'click']);
    expect(note()).toBe('');
  });
});
