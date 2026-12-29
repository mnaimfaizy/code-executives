/**
 * PythonInstrumenter — Generates Python wrapper code that uses sys.monitoring
 * (Python 3.12+) to capture execution state at each line.
 *
 * The callbacks capture: line number, local variables, call stack depth.
 * Internal Pyodide frames are filtered out — only user code is traced.
 * The collected records are serialized to JSON and returned to JavaScript, where
 * `parsePythonSteps` turns them into the steps every trace holds (ADR 0004).
 *
 * Python records values only: a step's snapshot has frames and no heap objects, so
 * a list shows as its text and two names for one list cannot be told apart. A record
 * is taken when a line is about to run, so a step shows what the lines before it did.
 *
 * The step limit is the JavaScript tracer's, and it stops the run: the callback that would
 * record one step more raises instead, and so does every one after it, so the learner's own
 * `except` and `finally` cannot swallow the stop. The steps recorded so far are kept.
 *
 * sys.settrace is not used because it changes the program: after each event Python 3.12
 * writes the locals back to the frame, and up to at least 3.12.7 (Pyodide's version) that
 * sets the variable of a module-level comprehension to None, so correct code fails.
 */

import { slotKey } from '../../../shared/snapshot';
import type { Slot, StackFrame } from '../../../shared/snapshot';
import { DEFAULT_MAX_STEPS } from '../tracer';
import type { Step } from '../tracer';

/**
 * Generate the Python instrumentation wrapper that uses sys.monitoring.
 *
 * The wrapper:
 * 1. Registers callbacks that fire on every line, call and return
 * 2. Captures local variables, call stack, and line numbers
 * 3. Filters out Pyodide internals (exec frames, importlib, etc.)
 * 4. Stores one record per line in a JSON-serializable list
 * 5. Stops the run when it would take more than `maxSteps` records
 * 6. Leaves the list and how the run ended (a `TraceOutcome`) in globals after execution
 */
export function wrapPythonCodeWithTrace(
  userCode: string,
  maxSteps: number = DEFAULT_MAX_STEPS
): string {
  // Escape the user code for embedding in a Python string.
  // We use base64 encoding to avoid any escaping issues.
  const encoded = btoa(unescape(encodeURIComponent(userCode)));

  return `
import sys
import json
import base64
import traceback

_records = []
_call_stack = []
_stopped = [False]
_line_tables = {}
_MAX_STEPS = ${maxSteps}
_TRACE_FILE = '<user_code>'

class _StepLimit(BaseException):
    pass

def _safe_repr(val, depth=0):
    if depth > 3:
        return '(deep)'
    try:
        if val is None:
            return None
        if isinstance(val, (int, float, bool)):
            return val
        if isinstance(val, str):
            if len(val) > 200:
                return val[:200] + '...'
            return val
        if isinstance(val, (list, tuple)):
            if len(val) > 20:
                return [_safe_repr(v, depth + 1) for v in val[:20]] + ['...(' + str(len(val)) + ' total)']
            return [_safe_repr(v, depth + 1) for v in val]
        if isinstance(val, dict):
            result = {}
            keys = list(val.keys())[:20]
            for k in keys:
                result[str(k)] = _safe_repr(val[k], depth + 1)
            if len(val) > 20:
                result['...'] = '(' + str(len(val)) + ' keys total)'
            return result
        if isinstance(val, set):
            return list(val)[:20]
        return str(val)
    except Exception:
        return '(error)'

def _get_type(val):
    if val is None:
        return 'null'
    if isinstance(val, bool):
        return 'boolean'
    if isinstance(val, int):
        return 'number'
    if isinstance(val, float):
        return 'number'
    if isinstance(val, str):
        return 'string'
    if isinstance(val, (list, tuple)):
        return 'array'
    if isinstance(val, dict):
        return 'object'
    return type(val).__name__

def _capture_vars(local_vars):
    result = []
    for name, val in local_vars.items():
        if name.startswith('_') and name not in ('__builtins__',):
            continue
        if name == '__builtins__':
            continue
        result.append({
            'name': name,
            'value': _safe_repr(val),
            'type': _get_type(val)
        })
    return result

_mon = sys.monitoring
_events = _mon.events
_TOOL = _mon.DEBUGGER_ID

def _is_user_code(code):
    filename = code.co_filename
    return filename == _TRACE_FILE or filename.endswith('<string>')

def _is_traced(code):
    return _is_user_code(code) and (code.co_name == '<module>' or not code.co_name.startswith('_'))

def _check_stopped(code):
    # Raised again on every line and loop round, so no except or finally keeps the run alive
    if _stopped[0] and _is_user_code(code):
        raise _StepLimit

def _on_enter(code, *_):
    if _is_traced(code):
        _call_stack.append({'functionName': code.co_name})

def _on_leave(code, *_):
    if _is_traced(code) and _call_stack:
        _call_stack.pop()

def _record(frame, line):
    if len(_records) >= _MAX_STEPS:
        _stopped[0] = True
        # A generator the stop leaves behind is closed: its finally block is not the learner's error
        sys.unraisablehook = lambda *_: None
        raise _StepLimit
    local_vars = {k: v for k, v in frame.f_locals.items()
                   if not k.startswith('__') and not callable(v)}
    _records.append({
        'line': line,
        'callStack': list(_call_stack),
        'variables': _capture_vars(local_vars)
    })

def _on_line(code, line):
    _check_stopped(code)
    if _is_traced(code):
        _record(sys._getframe(1), line)

def _line_at(code, offset):
    if code not in _line_tables:
        _line_tables[code] = list(code.co_lines())
    for start, end, line in _line_tables[code]:
        if start <= offset < end:
            return line
    return None

def _on_jump(code, offset, destination):
    # 'while True: pass' is one instruction that jumps to itself
    if destination > offset:
        return
    _check_stopped(code)
    # A loop written on one line never starts a new line, so LINE misses its rounds
    if _is_traced(code):
        line = _line_at(code, destination)
        if line is not None and line == _line_at(code, offset):
            _record(sys._getframe(1), line)

_CALLBACKS = {
    _events.PY_START: _on_enter,
    _events.PY_RESUME: _on_enter,
    _events.PY_THROW: _on_enter,
    _events.PY_RETURN: _on_leave,
    _events.PY_YIELD: _on_leave,
    _events.PY_UNWIND: _on_leave,
    _events.LINE: _on_line,
    _events.JUMP: _on_jump,
}

# Decode and execute user code with tracing
_user_code = base64.b64decode('${encoded}').decode('utf-8')
_unraisable_hook = sys.unraisablehook
_mon.use_tool_id(_TOOL, 'playground')
for _event, _callback in _CALLBACKS.items():
    _mon.register_callback(_TOOL, _event, _callback)
try:
    _compiled = compile(_user_code, _TRACE_FILE, 'exec')
    _mon.set_events(_TOOL, sum(_CALLBACKS))
    # A namespace of its own, so that the wrapper's imports are not the learner's variables
    exec(_compiled, {'__name__': '__main__'})
except BaseException as e:
    # Once the run is stopped, whatever comes out of it is the stop
    if not _stopped[0]:
        if not isinstance(e, Exception):
            raise
        print(f"Error: {e}", file=sys.stderr)
finally:
    sys.unraisablehook = _unraisable_hook
    _mon.set_events(_TOOL, _events.NO_EVENTS)
    for _event in _CALLBACKS:
        _mon.register_callback(_TOOL, _event, None)
    _mon.free_tool_id(_TOOL)

# Make the records, and how the run ended, available to JavaScript
_instrumentation_result = json.dumps(_records)
_instrumentation_outcome = 'step-limit' if _stopped[0] else 'completed'
`;
}

/** What the trace function records each time a line is about to run */
interface PythonRecord {
  line: number;
  callStack: Array<{ functionName: string }>;
  /** The locals of the function that is running */
  variables: Array<{ name: string; value: unknown }>;
}

const MAX_VALUE_LENGTH = 60;

/** A recorded value as Python would write it */
function pythonText(value: unknown): string {
  if (value === null || value === undefined) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (typeof value === 'string') return `'${value}'`;
  if (Array.isArray(value)) return `[${value.map(pythonText).join(', ')}]`;
  if (typeof value === 'object') {
    const pairs = Object.entries(value).map(([key, item]) => `'${key}': ${pythonText(item)}`);
    return `{${pairs.join(', ')}}`;
  }
  return String(value);
}

const cut = (text: string): string =>
  text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;

/**
 * Turn the JSON the trace function produced into steps.
 *
 * A record holds the locals of the running function only, so a frame further down the
 * stack keeps the slots it had when it was last on top. A frame's id is its depth.
 */
export function parsePythonSteps(json: string): Step[] {
  let records: PythonRecord[];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    records = parsed as PythonRecord[];
  } catch {
    return [];
  }

  const steps: Step[] = [];
  /** The slots each depth had when it was last on top */
  const known: Slot[][] = [];
  let previous: StackFrame[] = [];

  for (const record of records) {
    // The module's own code is the first entry of the call stack
    const names = record.callStack.map(({ functionName }) =>
      functionName === '<module>' ? 'global' : functionName
    );
    if (names.length === 0) names.push('global');
    const top = names.length - 1;
    known.length = names.length;
    known[top] = record.variables.map(({ name, value }) => ({
      name,
      value: cut(pythonText(value)),
    }));

    const frames: StackFrame[] = names.map((name, depth) => ({
      id: `frame-${depth}`,
      name,
      slots: known[depth] ?? [],
    }));

    const before = previous[top];
    const focus = frames[top].slots
      .filter((slot) => before?.slots.find((old) => old.name === slot.name)?.value !== slot.value)
      .map((slot) => slotKey(frames[top].id, slot.name));
    if (!before) focus.unshift(frames[top].id);

    steps.push({
      snapshot: { frames, objects: [] },
      line: record.line,
      focus,
      kind: 'statement',
      consoleLength: 0,
      truncated: false,
    });
    previous = frames;
  }
  return steps;
}
