import { useRef, useCallback } from 'react';
import type { editor } from 'monaco-editor';
import type { Monaco } from '@monaco-editor/react';
import { playgroundTokens } from '../components/theme/tokens';
import { prepareTypeScript } from '../services/transpileTypeScript';
import type { PlaygroundLanguage } from '../types';

/**
 * Custom dark theme name for Monaco. Pass it as the `theme` prop of `<Editor>`,
 * not in its options: the wrapper sets the prop (default "light") after creating
 * the editor, which overrides a theme given in the options.
 */
export const PLAYGROUND_THEME = 'playground-space' as const;

/** Map PlaygroundLanguage to Monaco language ID */
const LANGUAGE_MAP: Record<PlaygroundLanguage, string> = {
  javascript: 'javascript',
  typescript: 'typescript',
  python: 'python',
};

/** File extension map for display */
export const FILE_EXTENSION_MAP: Record<PlaygroundLanguage, string> = {
  javascript: 'main.js',
  typescript: 'main.ts',
  python: 'main.py',
};

/**
 * Build the custom dark theme matching our space palette.
 *
 * Every colour must be hex (`#rrggbb` or `#rrggbbaa`): Monaco draws anything else,
 * `rgba()` included, as solid red.
 */
export function createSpaceTheme(): editor.IStandaloneThemeData {
  const { colors } = playgroundTokens;
  return {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: '', foreground: 'e0e0ff', background: '0d0d22' },
      { token: 'comment', foreground: '6b6b99', fontStyle: 'italic' },
      { token: 'keyword', foreground: '8b5cf6' },
      { token: 'string', foreground: '00ff88' },
      { token: 'number', foreground: '00d4ff' },
      { token: 'type', foreground: '33ddff' },
      { token: 'function', foreground: 'e0e0ff' },
      { token: 'variable', foreground: 'a0a0cc' },
      { token: 'operator', foreground: 'ffaa00' },
      { token: 'delimiter', foreground: '6b6b99' },
    ],
    colors: {
      'editor.background': colors.editor.background,
      'editor.foreground': colors.text.primary,
      'editor.lineHighlightBackground': colors.editor.lineHighlight,
      'editor.selectionBackground': colors.editor.selection,
      'editorCursor.foreground': colors.editor.cursor,
      'editorLineNumber.foreground': colors.text.muted,
      'editorLineNumber.activeForeground': colors.accent.electricBlue,
      'editorGutter.background': colors.editor.gutter,
      'editor.inactiveSelectionBackground': '#8b5cf61a',
      'editorIndentGuide.activeBackground': colors.border.default,
      'editorBracketMatch.background': '#00d4ff26',
      'editorBracketMatch.border': colors.accent.electricBlue,
      'scrollbarSlider.background': '#1a1a3e99',
      'scrollbarSlider.hoverBackground': '#3a3a6ecc',
      'scrollbarSlider.activeBackground': '#3a3a6e',
    },
  };
}

/** Default editor options for the playground */
export function getEditorOptions(): editor.IStandaloneEditorConstructionOptions {
  return {
    fontFamily: playgroundTokens.fonts.mono,
    fontSize: 14,
    lineHeight: 22,
    fontLigatures: true,
    minimap: { enabled: false },
    wordWrap: 'on',
    scrollBeyondLastLine: false,
    automaticLayout: true,
    tabSize: 2,
    renderLineHighlight: 'all',
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'on',
    smoothScrolling: true,
    padding: { top: 12, bottom: 12 },
    lineNumbers: 'on',
    glyphMargin: false,
    folding: true,
    bracketPairColorization: { enabled: true },
    suggest: { showMethods: true, showFunctions: true },
    quickSuggestions: true,
    parameterHints: { enabled: true },
    formatOnPaste: true,
    formatOnType: true,
    'semanticHighlighting.enabled': true,
    accessibilitySupport: 'auto',
    // Performance optimizations — disable heavy features not needed for playground
    codeLens: false,
    colorDecorators: false,
    inlayHints: { enabled: 'off' },
    lightbulb: { enabled: 'off' as unknown as editor.ShowLightbulbIconMode },
    hover: { above: false },
    links: false,
    renderWhitespace: 'none',
    occurrencesHighlight: 'off',
    selectionHighlight: false,
    matchBrackets: 'near',
  };
}

/** Get the Monaco language ID for a PlaygroundLanguage */
export function getMonacoLanguage(language: PlaygroundLanguage): string {
  return LANGUAGE_MAP[language];
}

/** Marker owners that are languages: Monaco's TypeScript service signs its errors with one. */
const LANGUAGE_IDS = Object.values(LANGUAGE_MAP);

/**
 * Removes the errors of a language the editor is no longer in. Monaco clears them when the
 * language changes, but a JavaScript check that was still running then (the first one waits
 * for the TypeScript worker to load) adds its errors to the Python code when it ends.
 */
function clearOtherLanguagesMarkers(editor: editor.IStandaloneCodeEditor, monaco: Monaco): void {
  const model = editor.getModel();
  if (!model) return;
  const language = model.getLanguageId();
  for (const owner of LANGUAGE_IDS) {
    if (owner === language) continue;
    if (monaco.editor.getModelMarkers({ owner, resource: model.uri }).length > 0) {
      monaco.editor.setModelMarkers(model, owner, []);
    }
  }
}

interface UseMonacoReturn {
  /** Call on Monaco's beforeMount to register our theme and set up TypeScript */
  handleBeforeMount: (monaco: Monaco) => void;
  /** Call on Monaco's onMount to store the editor reference */
  handleEditorMount: (editor: editor.IStandaloneCodeEditor, monaco: Monaco) => void;
  /** Current editor instance ref (null before mount) */
  editorRef: React.RefObject<editor.IStandaloneCodeEditor | null>;
}

/**
 * Hook to manage Monaco Editor lifecycle and configuration.
 * Registers the custom space theme and provides editor instance access.
 */
export function useMonaco(onExecute?: () => void): UseMonacoReturn {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  const handleBeforeMount = useCallback((monaco: Monaco): void => {
    // Register space dark theme
    monaco.editor.defineTheme(PLAYGROUND_THEME, createSpaceTheme());
    prepareTypeScript(monaco);
  }, []);

  const handleEditorMount = useCallback(
    (editor: editor.IStandaloneCodeEditor, monaco: Monaco): void => {
      editorRef.current = editor;

      // Ctrl+Enter → run code
      editor.addAction({
        id: 'playground-run',
        label: 'Run Code',
        keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
        run: () => {
          onExecute?.();
        },
      });

      // Ctrl+S → prevent browser save dialog
      editor.addAction({
        id: 'playground-save-noop',
        label: 'Save (disabled)',
        keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
        run: () => {
          // No-op: prevents browser default
        },
      });

      const markers = monaco.editor.onDidChangeMarkers(() =>
        clearOtherLanguagesMarkers(editor, monaco)
      );
      editor.onDidDispose(() => markers.dispose());

      // Focus editor on mount, but not on a touch screen: there the focus can open the
      // on-screen keyboard over half of the page
      if (!window.matchMedia('(pointer: coarse)').matches) editor.focus();
    },
    [onExecute]
  );

  return {
    handleBeforeMount,
    handleEditorMount,
    editorRef,
  };
}
