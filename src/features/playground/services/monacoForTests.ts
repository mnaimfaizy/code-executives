/**
 * Test support: the TypeScript half of Monaco, without the editor and without a web worker.
 *
 * jsdom cannot run Monaco, but its TypeScript worker is a plain class: this drives that very
 * class, with the compiler and the library types Monaco ships. Like Monaco, it keeps one
 * worker until the compiler options change and then starts a new one.
 */

// @ts-expect-error Monaco publishes no types for its worker
import { create } from 'monaco-editor/languages/features/typescript/tsWorker.js';

interface Diagnostic {
  start?: number;
  code: number;
  messageText: string | { messageText: string };
}

interface Worker {
  getSyntacticDiagnostics(fileName: string): Promise<Diagnostic[]>;
  getSemanticDiagnostics(fileName: string): Promise<Diagnostic[]>;
  getEmitOutput(
    fileName: string
  ): Promise<{ outputFiles: Array<{ name: string; text: string }>; emitSkipped: boolean }>;
}

interface Model {
  uri: { toString(): string; path: string };
  version: number;
  getValue(): string;
  getLanguageId(): string;
  getPositionAt(offset: number): { lineNumber: number };
  getLineContent(line: number): string;
  getOffsetAt(position: { lineNumber: number; column: number }): number;
  dispose(): void;
}

export function createMonacoForTests() {
  const models: Model[] = [];
  let options: Record<string, unknown> = { allowNonTsExtensions: true, target: 99 };
  const extraLibs: Record<string, { content: string; version: number }> = {};
  let worker: Worker | null = null;
  const counts = { workers: 0 };
  let version = 0;

  const typescript = {
    ScriptTarget: { ESNext: 99 },
    ModuleKind: { ESNext: 99 },
    typescriptDefaults: {
      getCompilerOptions: () => options,
      setCompilerOptions: (next: Record<string, unknown>) => {
        options = next;
        worker = null;
      },
      addExtraLib: (content: string, filePath: string) => {
        extraLibs[filePath] = { content, version: 1 };
      },
    },
    getTypeScriptWorker: async () => async (): Promise<Worker> => {
      if (!worker) {
        counts.workers++;
        worker = create(
          { getMirrorModels: () => models },
          { compilerOptions: options, extraLibs }
        ) as Worker;
      }
      return worker;
    },
  };

  const monaco = {
    typescript,
    languages: {},
    Uri: {
      parse: (uri: string) => ({ toString: () => uri, path: uri.replace(/^\w+:\/\//, '') }),
    },
    editor: {
      defineTheme: () => {},
      getModels: () => models,
      getModel: (uri: { toString(): string }) =>
        models.find((model) => model.uri.toString() === uri.toString()) ?? null,
      createModel: (source: string, language: string, uri: Model['uri']): Model => {
        const model: Model = {
          uri,
          // The worker caches by address and version, and tests use one address for many sources
          version: ++version,
          getValue: () => source,
          getLanguageId: () => language,
          getPositionAt: (offset) => ({ lineNumber: source.slice(0, offset).split('\n').length }),
          getLineContent: (line) => source.split('\n')[line - 1],
          getOffsetAt: ({ lineNumber, column }) =>
            source.split('\n', lineNumber - 1).join('\n').length +
            (lineNumber > 1 ? 1 : 0) +
            (column - 1),
          dispose: () => {
            models.splice(models.indexOf(model), 1);
          },
        };
        models.push(model);
        return model;
      },
    },
  };

  /** What the editor would underline in this code: "line: message", one per error */
  const underlined = async (source: string): Promise<string[]> => {
    const uri = monaco.Uri.parse('file:///underlined.ts');
    const model = monaco.editor.createModel(source, 'typescript', uri);
    try {
      const service = await (await typescript.getTypeScriptWorker())();
      const found = await service.getSemanticDiagnostics(uri.toString());
      return found.map(({ start = 0, messageText }) => {
        const text = typeof messageText === 'string' ? messageText : messageText.messageText;
        return `${model.getPositionAt(start).lineNumber}: ${text}`;
      });
    } finally {
      model.dispose();
    }
  };

  return { monaco, counts, underlined, getOptions: () => options };
}
