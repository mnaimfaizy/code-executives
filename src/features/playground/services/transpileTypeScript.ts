/**
 * Strip the types from the learner's TypeScript so it can be instrumented and run.
 *
 * Uses the TypeScript worker that Monaco already ships for the editor, so there is
 * no compiler in our bundle: `loader.init()` resolves to the same lazily loaded
 * Monaco the editor uses. The emit does not down-level (target and module are
 * ESNext, no helpers), and it comes with a source map so that every line reported
 * for the emitted code can be turned back into a line of the TypeScript source.
 *
 * Decorators are the exception: no browser runs them as written, so the compiler turns them
 * into calls of helpers the sandbox has (`decoratorSupport.ts`). They are the older kind that
 * TypeScript calls experimental, `(target, propertyKey, descriptor)`, because that is the
 * kind the Decorators lesson teaches and the frameworks it names use.
 */

import { loader, type Monaco } from '@monaco-editor/react';
import type { editor, Uri } from 'monaco-editor';
import { REFLECT_METADATA_TYPES } from '../components/execution/decoratorSupport';
import { findCompiledDecorators, type CompiledDecorators } from './compiledDecorators';
import { createDecoratorJudge, isTypedAsNewer } from './newerDecorators';
import { createLineMapper } from './sourceMapLines';

export type TranspileResult =
  | {
      ok: true;
      /** JavaScript with the types removed */
      code: string;
      /** Turns a line of `code` into the line of the TypeScript source (both 1-based) */
      mapLine: (line: number) => number;
      /** Variables in `code` that the compiler added: the steps leave them out */
      addedNames: string[];
    }
  | {
      ok: false;
      /** What went wrong, ready for the Console */
      message: string;
      /** Line of the TypeScript source (1-based), when the failure has one */
      line?: number;
    };

// The parts of Monaco's TypeScript API used here. Monaco moved the namespace from
// `monaco.languages.typescript` to `monaco.typescript` in 0.55, so it is looked up
// in both places and described structurally.
interface DiagnosticMessageChain {
  messageText: string;
}

interface SyntaxDiagnostic {
  start?: number;
  messageText: string | DiagnosticMessageChain;
}

interface EmitOutput {
  outputFiles: Array<{ name: string; text: string }>;
  emitSkipped: boolean;
}

interface TypeScriptWorker {
  getSyntacticDiagnostics(fileName: string): Promise<SyntaxDiagnostic[]>;
  getEmitOutput(fileName: string): Promise<EmitOutput>;
  getQuickInfoAtPosition(
    fileName: string,
    offset: number
  ): Promise<{ displayParts?: Array<{ text: string }> } | undefined>;
}

interface TypeScriptApi {
  ScriptTarget: { ESNext: number };
  ModuleKind: { ESNext: number };
  typescriptDefaults: {
    getCompilerOptions(): Record<string, unknown>;
    setCompilerOptions(options: Record<string, unknown>): void;
    addExtraLib(content: string, filePath?: string): unknown;
  };
  getTypeScriptWorker(): Promise<(...uris: Uri[]) => Promise<TypeScriptWorker>>;
}

function findTypeScriptApi(monaco: Monaco): TypeScriptApi | undefined {
  const candidates = [
    (monaco as unknown as { typescript?: Partial<TypeScriptApi> }).typescript,
    (monaco.languages as unknown as { typescript?: Partial<TypeScriptApi> } | undefined)
      ?.typescript,
  ];
  const api = candidates.find((candidate) => typeof candidate?.getTypeScriptWorker === 'function');
  return api as TypeScriptApi | undefined;
}

/** How the worker is set to compile class fields; null until its options are set */
let fieldsAre: 'defined' | 'assigned' | null = null;

/**
 * Ask for an emit that keeps the code as written, with a source map.
 *
 * Class fields stay fields ('defined'), except in code that decorates one. A decorator can
 * only put an accessor on the prototype, and a real field would hide it on every instance;
 * projects that use these decorators have the compiler assign fields in the constructor
 * instead ('assigned'). Changing the options restarts the worker, so they are only set when
 * they differ.
 */
function setCompilerOptions(ts: TypeScriptApi, fields: 'defined' | 'assigned'): void {
  if (fieldsAre === fields) return;
  if (fieldsAre === null) {
    ts.typescriptDefaults.addExtraLib(REFLECT_METADATA_TYPES, 'file:///reflect-metadata.d.ts');
  }
  ts.typescriptDefaults.setCompilerOptions({
    ...ts.typescriptDefaults.getCompilerOptions(),
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    sourceMap: true,
    noEmitHelpers: true,
    importHelpers: false,
    removeComments: false,
    experimentalDecorators: true,
    useDefineForClassFields: fields === 'defined',
  });
  fieldsAre = fields;
}

/**
 * Give the editor the options a run compiles with before it checks any code, so that it does
 * not underline a decorator that runs.
 */
export function prepareTypeScript(monaco: Monaco): void {
  const ts = findTypeScriptApi(monaco);
  if (ts && fieldsAre === null) setCompilerOptions(ts, 'defined');
}

/**
 * The editor's own model when it holds exactly this source, so that no second
 * copy of the learner's declarations exists while the worker reads it.
 */
function findEditorModel(monaco: Monaco, source: string): editor.ITextModel | undefined {
  const models: editor.ITextModel[] = monaco.editor.getModels();
  return models.find(
    (model) => model.getLanguageId() === 'typescript' && model.getValue() === source
  );
}

const SCRATCH_URI = 'file:///playground-run.ts';

/** A model of our own for the source, when the editor does not hold it (any more) */
function createScratchModel(monaco: Monaco, source: string): editor.ITextModel {
  const uri = monaco.Uri.parse(SCRATCH_URI);
  monaco.editor.getModel(uri)?.dispose();
  return monaco.editor.createModel(source, 'typescript', uri);
}

interface Emitted {
  code: string;
  mapLine: (line: number) => number;
  decorators: CompiledDecorators;
}

/** The compiler's JavaScript for a file, or null when it emitted none */
async function emit(worker: TypeScriptWorker, fileName: string): Promise<Emitted | null> {
  const output = await worker.getEmitOutput(fileName);
  const js = output.outputFiles.find((file) => file.name.endsWith('.js'));
  const map = output.outputFiles.find((file) => file.name.endsWith('.js.map'));
  if (output.emitSkipped || !js) return null;

  const mappings = map ? (JSON.parse(map.text) as { mappings?: string }).mappings : null;
  // The comment that points at the map is the last line; nothing fetches it here
  const code = js.text.replace(/\r?\n?\/\/# sourceMappingURL=.*\s*$/, '\n');
  return { code, mapLine: createLineMapper(mappings), decorators: findCompiledDecorators(code) };
}

/**
 * The source line of the first decorator that is of the newer, standard kind, or null. Such a
 * decorator would be called with the older arguments and go wrong far from the cause, so the
 * run says it up front instead.
 */
async function findNewerDecorator(
  { mapLine, decorators }: Emitted,
  model: editor.ITextModel,
  worker: TypeScriptWorker
): Promise<number | null> {
  if (!decorators.program) return null;
  const judge = createDecoratorJudge(decorators.program);
  // The types are gone from the emitted code: they are asked of the worker, and only where the
  // source could name one
  const mayBeTyped = model.getValue().includes('DecoratorContext');

  for (const use of decorators.uses) {
    const line = mapLine(use.line);
    const kind = judge(use);
    if (kind === 'newer') return line;
    if (kind === 'both' || !mayBeTyped) continue;

    let callee = use.decorator;
    let calls = 0;
    for (; callee.type === 'CallExpression'; calls++) callee = callee.callee;
    const name: unknown = callee.type === 'MemberExpression' ? callee.property.name : callee.name;
    if (typeof name !== 'string') continue;
    const written = new RegExp(
      `@\\s*(?:[\\w$]+\\s*\\.\\s*)*${name.replaceAll('$', '\\$')}(?![\\w$])`,
      'g'
    );
    for (const match of model.getLineContent(line).matchAll(written)) {
      // The worker says nothing about a place in a comment or a string
      const info = await worker.getQuickInfoAtPosition(
        model.uri.toString(),
        model.getOffsetAt({ lineNumber: line, column: match.index + match[0].length })
      );
      const shown = info?.displayParts?.map((part) => part.text).join('') ?? '';
      if (isTypedAsNewer(shown, calls)) return line;
    }
  }
  return null;
}

export async function transpileTypeScript(source: string): Promise<TranspileResult> {
  let scratch: editor.ITextModel | undefined;

  try {
    const monaco = await loader.init();
    const ts = findTypeScriptApi(monaco);
    if (!ts) throw new Error('the editor has no TypeScript support');
    prepareTypeScript(monaco);

    const model: editor.ITextModel =
      findEditorModel(monaco, source) ?? (scratch = createScratchModel(monaco, source));

    const fileName = model.uri.toString();
    const startWorker = async (): Promise<TypeScriptWorker> =>
      (await ts.getTypeScriptWorker())(model.uri);
    let worker = await startWorker();

    const syntaxErrors = await worker.getSyntacticDiagnostics(fileName);
    if (syntaxErrors.length > 0) {
      const first = syntaxErrors[0];
      const text =
        typeof first.messageText === 'string' ? first.messageText : first.messageText.messageText;
      return {
        ok: false,
        message: `TypeScript syntax error: ${text}`,
        line: first.start === undefined ? undefined : model.getPositionAt(first.start).lineNumber,
      };
    }

    let output = await emit(worker, fileName);
    // The emit itself says whether the code decorates a field
    const fields = output?.decorators.onField ? 'assigned' : 'defined';
    if (output && fields !== fieldsAre) {
      setCompilerOptions(ts, fields);
      worker = await startWorker();
      output = await emit(worker, fileName);
    }
    if (!output) {
      return {
        ok: false,
        message: 'TypeScript could not be compiled: the compiler emitted nothing',
      };
    }

    const { code, mapLine, decorators } = output;
    const newer = await findNewerDecorator(output, model, worker);
    if (newer !== null) {
      return {
        ok: false,
        message:
          'This decorator is the newer, standard kind: (value, context). ' +
          'The Playground runs the older kind: (target, propertyKey, descriptor).',
        line: newer,
      };
    }

    return {
      ok: true,
      code,
      // A step on a decorator call is a step on the learner's `@` line
      mapLine: (line) => mapLine(decorators.lines.get(line) ?? line),
      addedNames: [...decorators.addedNames],
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return { ok: false, message: `TypeScript could not be compiled: ${reason}` };
  } finally {
    scratch?.dispose();
  }
}
