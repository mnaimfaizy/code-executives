import React, { useEffect, useRef, useState } from 'react';
import { Database, Cpu, Package, RefreshCw, LayoutList, ArrowRight, Lightbulb } from 'lucide-react';
import TwoDLayout from '../../../../components/TwoDLayout';
import StackHeapStory from './StackHeapStory';
import MemoryHeap2D, { type MemoryHeap2DHandle } from '../visualizations/2d/MemoryHeap2D';
import { type Speed } from '../../../../components/shared/RunnerToolbar';
import OutputPanel, { type OutputLine } from '../../../../components/shared/OutputPanel';
import InstrumentedSource, { type Segment } from '../../../../components/shared/InstrumentedSource';
import Editor from '../../../../components/shared/Editor';
import useRunner from '../../../../hooks/useRunner';
import SandboxFrame, {
  type SandboxFrameHandle,
} from '../../../playground/components/execution/SandboxFrame';
import { DEFAULT_EXECUTION_TIMEOUT_MS } from '../../../playground/types';
import {
  HEAP_TRACE_LIMITS,
  functionBodies,
  heapInstructions,
  instrumentHeapCode,
  splitByFunction,
  type FunctionBody,
  type HeapInstruction,
} from '../../utils/heapProgram';
import { colorForLabel, resetLabelColors } from '../../utils/labelColors';
import SectionPractice from '../../../../shared/components/practice/SectionPractice';

/** What the editor's source came to: the calls to play back, and the bodies to highlight. */
type Compiled = { program: HeapInstruction[]; functions: FunctionBody[] };

function parseProgram(src: string): HeapInstruction[] {
  const lines = src
    .split(/\r?\n/g)
    .map((l) => l.trim())
    .filter(Boolean);
  const program: HeapInstruction[] = [];
  for (const line of lines) {
    const [cmd, ...rest] = line.split(/\s+/);
    if (cmd === 'alloc') {
      const label = rest[0] || 'obj';
      const size = rest[1] ? Number(rest[1]) : undefined;
      program.push({ type: 'alloc', label, size });
    } else if (cmd === 'free') {
      const label = rest[0];
      program.push({ type: 'free', label });
    }
  }
  return program;
}

const DEFAULT_DSL = `// Simple heap DSL
// alloc <label> [size]
// free [label]
alloc user 3
alloc settings 2
alloc list 5
free settings
alloc cache 4`;

const DEFAULT_JS = `// Write JavaScript. Use alloc(label, size?) and free(label?) to emit heap events.
function createUser(name) {
  // Allocate a user object
  alloc('user', 3);
  return { name };
}

function loadSettings() {
  alloc('settings', 2);
}

function main() {
  console.log('Starting heap demo');
  const u = createUser('Ada');
  loadSettings();
  free('settings');
  alloc('cache', 4);
}

main();`;

const MemoryHeap: React.FC = () => {
  const heapRef = useRef<MemoryHeap2DHandle | null>(null);
  const [inputMode, setInputMode] = useState<'js' | 'dsl'>('js');
  const [source, setSource] = useState<string>(DEFAULT_JS);
  const [output, setOutput] = useState<OutputLine[]>([{ text: 'Ready.', kind: 'info' }]);
  const [ip, setIp] = useState<number>(0);
  const [speed, setSpeed] = useState<Speed>('very-slow');
  const [running] = useState<boolean>(false); // kept for minimal UI logic compatibility if needed
  const runnerRef = useRef<number | null>(null);
  const compiledRef = useRef<Compiled | null>(null);
  const sandboxRef = useRef<SandboxFrameHandle | null>(null);
  /** The compilation in progress. Editing or resetting replaces it, so its result is dropped. */
  const compilingRef = useRef<symbol | null>(null);

  const log = (msg: string, opts?: { label?: string; kind?: OutputLine['kind'] }) =>
    setOutput((o) => [...o, { text: msg, label: opts?.label, kind: opts?.kind }]);

  // interval timing now handled by useRunner

  const {
    toggleRun,
    step: runnerStep,
    reset: runnerReset,
    setSpeed: setRunnerSpeed,
  } = useRunner<HeapInstruction>({
    getProgram: () => compiledRef.current?.program ?? [],
    apply: async (ins) => {
      if (ins.type === 'alloc') {
        heapRef.current?.alloc(ins.label, ins.size);
        log(`alloc(${ins.label}${ins.size != null ? `, ${ins.size}` : ''})`, {
          label: ins.label,
          kind: 'alloc',
        });
      } else {
        const target = ins.label ?? heapRef.current?.getObjects().slice(-1)[0]?.id ?? '';
        heapRef.current?.free(target);
        log(`free(${ins.label ?? ''})`.trim(), { label: ins.label, kind: 'free' });
      }
    },
    getIntervalMs: (s) => (s === 'very-slow' ? 1600 : s === 'slow' ? 1000 : 450),
    onComplete: () => log('Program complete.', { kind: 'info' }),
  });

  // Bridge local state for compatibility
  useEffect(() => {
    setRunnerSpeed(speed);
  }, [speed, setRunnerSpeed]);

  /** Back to the start: whatever was compiled or playing belonged to the previous program. */
  const startOver = (message: string) => {
    runnerReset();
    heapRef.current?.reset();
    compiledRef.current = null;
    compilingRef.current = null;
    setIp(0);
    setOutput([{ text: message, kind: 'info' }]);
    resetLabelColors();
  };

  const compileJavaScript = async (
    sandbox: SandboxFrameHandle
  ): Promise<Compiled & { printed: OutputLine[] }> => {
    const functions = functionBodies(source);
    const instrumented = instrumentHeapCode(source);
    if (!instrumented.ok) {
      const { message, line } = instrumented.error;
      const text = `Compile error: ${message}${line ? ` (line ${line})` : ''}`;
      return { functions, program: [], printed: [{ text, kind: 'error' }] };
    }
    try {
      const { entries, trace } = await sandbox.execute(
        instrumented.code,
        DEFAULT_EXECUTION_TIMEOUT_MS,
        HEAP_TRACE_LIMITS
      );
      const printed = entries.map(({ type, args, line }): OutputLine => ({
        text: args.join(' ') + (line ? ` (line ${line})` : ''),
        kind: type,
      }));
      // The sandbox's own note comes last. The events played back after it would scroll it away.
      const last = printed[printed.length - 1];
      if (last?.kind === 'warn' && last.text.startsWith('Stopped after ')) last.pinned = true;
      return { functions, program: trace ? heapInstructions(trace) : [], printed };
    } catch (error) {
      // The sandbox was not there, or a newer run replaced this one (its result is dropped)
      const text = `Error: ${error instanceof Error ? error.message : String(error)}`;
      return { functions, program: [], printed: [{ text, kind: 'error' }] };
    }
  };

  /**
   * Runs `then` once the program is known. JavaScript runs once, in the sandbox, to collect its
   * alloc and free calls; Run and Step then play them back.
   */
  const whenCompiled = async (then: () => void) => {
    if (compiledRef.current) {
      then();
      return;
    }
    if (inputMode === 'dsl') {
      compiledRef.current = { program: parseProgram(source), functions: [] };
      then();
      return;
    }
    const sandbox = sandboxRef.current;
    if (compilingRef.current || !sandbox) return;
    const compiling = Symbol('compiling');
    compilingRef.current = compiling;
    const compiled = await compileJavaScript(sandbox);
    if (compilingRef.current !== compiling) return;
    compilingRef.current = null;
    compiledRef.current = compiled;
    if (compiled.printed.length) setOutput((o) => [...o, ...compiled.printed]);
    then();
  };

  const step = () =>
    whenCompiled(() => {
      runnerStep();
      setIp((n) => n + 1);
    });

  const run = () => whenCompiled(toggleRun);

  // Cleanup on unmount
  useEffect(() => {
    const id = runnerRef.current;
    return () => {
      if (id) clearInterval(id);
    };
  }, []);

  const buildSegments = (): Segment[] => {
    const { program, functions } = compiledRef.current ?? { program: [], functions: [] };
    const activeCaller = program[Math.min(ip, Math.max(0, program.length - 1))]?.caller;
    return splitByFunction(source, functions).map(({ text, label }) =>
      label === undefined
        ? { text }
        : { text, color: colorForLabel(label), emphasize: activeCaller === label }
    );
  };

  const showHighlighted = inputMode === 'js' && (running || ip > 0);

  const editor = (
    <Editor
      title="Editor"
      selectId="heap-input-mode-select"
      inputMode={inputMode}
      onInputModeChange={(mode) => {
        setInputMode(mode);
        setSource(mode === 'js' ? DEFAULT_JS : DEFAULT_DSL);
        startOver('Mode changed.');
      }}
      source={source}
      onSourceChange={(val) => {
        setSource(val);
        startOver('Program updated.');
      }}
      placeholderJs="Write JavaScript. Use alloc(label, size?) and free(label?) to emit heap events."
      placeholderDsl="Type instructions: alloc <label> [size] | free [label]"
      showHighlighted={showHighlighted}
      renderHighlighted={() => <InstrumentedSource segments={buildSegments()} />}
      running={running}
      speed={speed}
      onRunToggle={run}
      onStep={step}
      onReset={() => startOver('Reset.')}
      onSpeedChange={(s) => setSpeed(s)}
      onLoadExample={() => {
        setSource(inputMode === 'js' ? DEFAULT_JS : DEFAULT_DSL);
        startOver('Loaded example.');
      }}
      onClear={() => {
        setSource('');
        startOver('Program cleared.');
      }}
    />
  );

  const outputPanel = (
    <OutputPanel
      lines={output}
      colorForLabel={(l?: string) => (l ? colorForLabel(l) : undefined)}
    />
  );

  const canvas2D = (
    <div className="h-full p-2">
      <div className=" rounded-md border border-gray-300">
        <MemoryHeap2D ref={heapRef} colorFor={colorForLabel} />
      </div>
    </div>
  );

  return (
    <section className="mb-4">
      {/* Hero Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
          <Database className="w-5 h-5 text-green-600" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-gray-900 leading-tight">
            Memory Heap & Dynamic Allocation
          </h2>
          <p className="text-xs text-gray-500">
            dynamic object pool · unstructured allocation · GC-managed
          </p>
        </div>
      </div>

      {/* Engine Context Introduction */}
      <div className="mb-4 rounded-xl bg-green-50 border border-green-100 p-4">
        <h3 className="mb-2 text-sm font-semibold text-green-900 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-green-600" />
          Role in JavaScript Engine
        </h3>
        <p className="mb-3 text-xs text-green-800 leading-relaxed">
          The Memory Heap is the engine's dynamic memory region where objects, strings, functions,
          and closures are allocated. It works closely with the Garbage Collector to manage memory
          lifecycle and prevent memory leaks.
        </p>
        <div className="flex flex-wrap items-center gap-1 text-xs font-medium">
          <strong className="text-green-800">Engine Integration:</strong>
          {['Call Stack references', 'Heap Objects', 'Garbage Collection', 'Memory Reclaim'].map(
            (step, i, arr) => (
              <React.Fragment key={step}>
                <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full">{step}</span>
                {i < arr.length - 1 && <span className="text-green-400">→</span>}
              </React.Fragment>
            )
          )}
        </div>
      </div>

      {/* Theory Section */}
      <div className="mb-4 bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
        <h3 className="mb-2 text-sm font-semibold text-gray-900 flex items-center gap-2">
          <LayoutList className="w-4 h-4 text-gray-600" />
          Heap Memory Management
        </h3>
        <p className="mb-3 text-sm text-gray-700 leading-relaxed">
          Unlike the structured Call Stack, the Heap is an <em>unstructured</em> memory pool for
          dynamic allocation. Objects are allocated on-demand and freed by garbage collection when
          no longer reachable.
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 mb-3">
          <div className="bg-gray-50 rounded-lg p-3">
            <p className="text-xs font-semibold text-gray-800 mb-2 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-green-500" />
              Allocation Types
            </p>
            <ul className="text-xs text-gray-700 space-y-1.5">
              {[
                'Objects & Arrays',
                'Function closures',
                'String literals',
                'Dynamic data structures',
              ].map((item) => (
                <li key={item} className="flex items-start gap-1.5">
                  <span className="mt-0.5 w-3.5 h-3.5 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-gray-50 rounded-lg p-3">
            <p className="text-xs font-semibold text-gray-800 mb-2 flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5 text-blue-500" />
              Memory Lifecycle
            </p>
            <ul className="text-xs text-gray-700 space-y-1.5">
              {[
                { phase: 'Allocation', desc: 'Reserve memory space', color: 'text-green-600' },
                { phase: 'Usage', desc: 'Access & modify data', color: 'text-blue-600' },
                { phase: 'Reachability', desc: 'GC root analysis', color: 'text-amber-600' },
                { phase: 'Collection', desc: 'Automatic cleanup', color: 'text-red-500' },
              ].map(({ phase, desc, color }) => (
                <li key={phase} className="flex items-start gap-1.5">
                  <ArrowRight className={`w-3 h-3 mt-0.5 flex-shrink-0 ${color}`} />
                  <span>
                    <strong>{phase}:</strong> {desc}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 flex items-start gap-2">
          <Lightbulb className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800 leading-relaxed">
            <strong>Key Insight:</strong> References on the Call Stack point into the Heap — when
            all stack references to an object are gone, the Garbage Collector can safely reclaim
            that memory, preventing leaks without manual intervention.
          </p>
        </div>
      </div>

      <div className="mb-4">
        <StackHeapStory />
        <p className="mt-3 text-sm text-slate-700" data-testid="garbage-collection-bridge">
          <a
            href="/javascript?section=Garbage%20Collection"
            className="font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-900"
          >
            See how the collector decides
          </a>
          : this story ends with a collection that reaches nothing. The Garbage Collection story
          follows one that has something to mark, and shows why two objects that reference each
          other are still reclaimed.
        </p>
      </div>

      <div className="mt-2">
        <TwoDLayout
          title="2D Visualization: Memory Heap"
          editor={editor}
          output={outputPanel}
          canvas={canvas2D}
        />
        <SandboxFrame ref={sandboxRef} />
      </div>

      <div className="mt-4">
        <SectionPractice moduleId="javascript" section="Memory Heap & Objects" />
      </div>
    </section>
  );
};

export default MemoryHeap;
