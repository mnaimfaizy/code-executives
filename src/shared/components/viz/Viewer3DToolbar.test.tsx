import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Viewer3DToolbar, { type Viewer3DToolbarProps } from './Viewer3DToolbar';

const setup = (overrides: Partial<Viewer3DToolbarProps> = {}) => {
  const props: Viewer3DToolbarProps = {
    is3D: true,
    preset: 'iso',
    hold: false,
    pan: false,
    command: vi.fn(),
    setPreset: vi.fn(),
    toggleHold: vi.fn(),
    togglePan: vi.fn(),
    reset: vi.fn(),
    fullscreen: { supported: true, isFullscreen: false, toggle: vi.fn() },
    ...overrides,
  };
  render(<Viewer3DToolbar {...props} />);
  return props;
};

describe('Viewer3DToolbar', () => {
  it('labels every control and names its shortcut in the tooltip', () => {
    setup();
    for (const [name, title] of [
      ['Zoom in', 'Zoom in (+)'],
      ['Zoom out', 'Zoom out (-)'],
      ['Fit', 'Fit'],
      ['Pan mode', 'Pan mode'],
      ['Hold view', 'Hold view (H)'],
      ['Reset view', 'Reset view (0)'],
      ['Full screen', 'Full screen (F)'],
    ])
      expect(screen.getByRole('button', { name })).toHaveAttribute('title', title);
    const presets = screen.getByRole('radiogroup', { name: 'View preset' });
    expect(presets).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Isometric view' })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    expect(screen.getByRole('radio', { name: 'Front view' })).toHaveAttribute(
      'aria-checked',
      'false'
    );
  });

  it('renders nothing in 2D', () => {
    setup({ is3D: false });
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
  });

  it('is one stop for Tab, and the arrow keys, Home and End move inside it', async () => {
    const user = userEvent.setup();
    const props = setup();
    const tool = (name: string) => screen.getByLabelText(name);

    await user.tab();
    expect(tool('Zoom in')).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(tool('Full screen')).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(tool('Zoom out')).toHaveFocus();
    await user.keyboard('{End}');
    expect(tool('Full screen')).toHaveFocus();
    await user.keyboard('{Home}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    // Moving to a view preset does not choose it
    expect(tool('Front view')).toHaveFocus();
    expect(props.setPreset).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(props.setPreset).toHaveBeenCalledWith('front');

    await user.tab();
    expect(document.body).toHaveFocus();
    await user.tab({ shift: true });
    expect(tool('Front view')).toHaveFocus();
  });

  it('keeps the keys it moves with from the page, where Home and End jump through a run', async () => {
    const user = userEvent.setup();
    const onPage = vi.fn((e: KeyboardEvent) => e.key);
    window.addEventListener('keydown', onPage);
    try {
      setup();
      screen.getByLabelText('Zoom in').focus();
      await user.keyboard('{End}{Home}{ArrowDown}{ArrowUp}');
      expect(onPage).not.toHaveBeenCalled();
      await user.keyboard('{ArrowRight}');
      expect(onPage).toHaveReturnedWith('ArrowRight');
    } finally {
      window.removeEventListener('keydown', onPage);
    }
  });

  it('leaves the keys that step the story and turn the camera alone', async () => {
    const user = userEvent.setup();
    const props = setup();
    await user.tab();
    await user.keyboard('{ArrowRight}{ArrowLeft}{Shift>}{ArrowDown}{/Shift}');
    expect(screen.getByLabelText('Zoom in')).toHaveFocus();
    expect(props.command).not.toHaveBeenCalled();
  });

  it('fires commands and toggles', async () => {
    const user = userEvent.setup();
    const props = setup({ hold: true });

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    await user.click(screen.getByRole('button', { name: 'Zoom out' }));
    await user.click(screen.getByRole('button', { name: 'Fit' }));
    expect(props.command).toHaveBeenNthCalledWith(1, { kind: 'zoomIn' });
    expect(props.command).toHaveBeenNthCalledWith(2, { kind: 'zoomOut' });
    expect(props.command).toHaveBeenNthCalledWith(3, { kind: 'fit' });

    await user.click(screen.getByRole('radio', { name: 'Top view' }));
    expect(props.setPreset).toHaveBeenCalledWith('top');

    expect(screen.getByRole('button', { name: 'Hold view' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Pan mode' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    await user.click(screen.getByRole('button', { name: 'Hold view' }));
    await user.click(screen.getByRole('button', { name: 'Pan mode' }));
    await user.click(screen.getByRole('button', { name: 'Reset view' }));
    await user.click(screen.getByRole('button', { name: 'Full screen' }));
    expect(props.toggleHold).toHaveBeenCalledOnce();
    expect(props.togglePan).toHaveBeenCalledOnce();
    expect(props.reset).toHaveBeenCalledOnce();
    expect(props.fullscreen.toggle).toHaveBeenCalledOnce();
  });
});
