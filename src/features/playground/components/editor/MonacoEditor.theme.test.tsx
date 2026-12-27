/**
 * Theme on mount, through the real @monaco-editor/react wrapper.
 *
 * The wrapper calls setTheme with its own `theme` prop ("light" by default)
 * right after creating the editor, so mocking it would hide a wrong theme.
 * Only Monaco itself is faked here.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { loader } from '@monaco-editor/react';
import MonacoEditor from './MonacoEditor';
import { PLAYGROUND_THEME } from '../../hooks/useMonaco';

function createFakeMonaco() {
  const definedThemes: string[] = [];
  const state = { theme: 'vs' };
  const applyTheme = (name: string) => {
    // Like Monaco, fall back to the light theme for a name it does not know
    state.theme = definedThemes.includes(name) ? name : 'vs';
  };
  const model = { dispose: vi.fn() };
  const instance = {
    addAction: vi.fn(),
    dispose: vi.fn(),
    focus: vi.fn(),
    getModel: () => model,
    onDidChangeModelContent: () => ({ dispose: vi.fn() }),
    onDidDispose: () => ({ dispose: vi.fn() }),
    restoreViewState: vi.fn(),
  };
  const monaco = {
    editor: {
      create: (_container: HTMLElement, options: { theme?: string }) => {
        if (options.theme) applyTheme(options.theme);
        return instance;
      },
      createModel: () => model,
      defineTheme: (name: string) => definedThemes.push(name),
      getModel: () => null,
      onDidChangeMarkers: () => ({ dispose: vi.fn() }),
      setTheme: applyTheme,
    },
    KeyCode: { Enter: 3, KeyS: 49 },
    KeyMod: { CtrlCmd: 2048 },
    Uri: { parse: (path: string) => path },
  };
  return { monaco, instance, state };
}

describe('MonacoEditor theme', () => {
  it('is the dark playground theme as soon as the editor mounts', async () => {
    const { monaco, instance, state } = createFakeMonaco();
    loader.config({ monaco: monaco as unknown as typeof import('monaco-editor') });

    render(<MonacoEditor code="" language="javascript" onChange={vi.fn()} onExecute={vi.fn()} />);

    await waitFor(() => expect(instance.focus).toHaveBeenCalled());
    expect(state.theme).toBe(PLAYGROUND_THEME);
  });
});
