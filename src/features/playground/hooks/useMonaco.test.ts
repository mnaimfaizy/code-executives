import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createSpaceTheme, useMonaco } from './useMonaco';

describe('createSpaceTheme', () => {
  it.each(Object.entries(createSpaceTheme().colors))(
    'gives %s as hex, because Monaco draws anything else as red',
    (_, colour) => {
      expect(colour).toMatch(/^#([0-9a-f]{6}|[0-9a-f]{8})$/i);
    }
  );
});

describe('errors of the language the editor has left', () => {
  /** A model, its errors by owner, and what the editor does with a new error. */
  function mountEditor(language: string) {
    const errors = new Map<string, unknown[]>();
    const listeners: Array<() => void> = [];
    const stopListening = vi.fn();
    const onDispose: Array<() => void> = [];
    const model = { uri: 'inmemory://model/1', getLanguageId: () => language };
    const monaco = {
      editor: {
        getModelMarkers: ({ owner }: { owner: string }) => errors.get(owner) ?? [],
        setModelMarkers: (_model: unknown, owner: string, markers: unknown[]) => {
          errors.set(owner, markers);
          listeners.forEach((listener) => listener());
        },
        onDidChangeMarkers: (listener: () => void) => {
          listeners.push(listener);
          return { dispose: stopListening };
        },
      },
      KeyMod: { CtrlCmd: 2048 },
      KeyCode: { Enter: 3, KeyS: 49 },
    };
    const editor = {
      addAction: vi.fn(),
      focus: vi.fn(),
      getModel: () => model,
      onDidDispose: (listener: () => void) => onDispose.push(listener),
    };
    const { result } = renderHook(() => useMonaco());
    type Mount = Parameters<typeof result.current.handleEditorMount>;
    result.current.handleEditorMount(editor as unknown as Mount[0], monaco as unknown as Mount[1]);
    return {
      report: (owner: string) => monaco.editor.setModelMarkers(model, owner, ['an error']),
      errorsOf: (owner: string) => errors.get(owner) ?? [],
      dispose: () => onDispose.forEach((listener) => listener()),
      stopListening,
    };
  }

  it('removes JavaScript errors that arrive once the code is Python', () => {
    const { report, errorsOf } = mountEditor('python');
    report('javascript');
    expect(errorsOf('javascript')).toEqual([]);
  });

  it('keeps the errors of the current language', () => {
    const { report, errorsOf } = mountEditor('javascript');
    report('javascript');
    report('typescript');
    expect(errorsOf('javascript')).toHaveLength(1);
    expect(errorsOf('typescript')).toEqual([]);
  });

  it('stops listening when the editor is disposed', () => {
    const { dispose, stopListening } = mountEditor('python');
    dispose();
    expect(stopListening).toHaveBeenCalledTimes(1);
  });
});
