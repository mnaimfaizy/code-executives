/**
 * PythonInstrumenter — Generates Python wrapper code that uses sys.monitoring
 * (Python 3.12+) to capture execution state at each line.
 *
 * The callbacks capture: line number, call stack, each frame's variables and the objects they
 * reach. Internal Pyodide frames are filtered out — only user code is traced.
 * What they collect is serialized to JSON and returned to JavaScript, where
 * `parsePythonSteps` turns it into the steps every trace holds (ADR 0004).
 *
 * Numbers, strings and other plain values are written in their slot, as in JavaScript, though
 * to Python they are objects too. Lists, tuples, dicts, sets and instances are heap objects,
 * known by `id()`, so two names for one list are two references to one object. Python uses an
 * address again once its object is freed: an object that a step does not reach is forgotten, and
 * whatever has its address later is a new one. (Freed and used again within one line, by an
 * object of the same type, cannot be told apart.)
 *
 * Only what the frames reach is recorded. JavaScript's tracer keeps what the program dropped and
 * marks it unreachable, but CPython frees most objects at that moment, so here they just go.
 *
 * Recording must not change the program. It keeps no reference to a learner's object once a
 * callback returns, so `__del__`, weak references and `sys.getrefcount` work as without it. (One
 * exception is Python 3.12's own: reading a function's variables leaves a copy of them on its
 * frame, so a count taken inside a function can be one higher.) And it reads objects without
 * calling the learner's methods (`__str__`, `__iter__`, properties).
 *
 * A record is taken when a line is about to run, so a step shows what the lines before it did.
 *
 * The step limit is the JavaScript tracer's, and it stops the run: the callback that would
 * record one step more raises instead, and so does every one after it, so the learner's own
 * `except` and `finally` cannot swallow the stop. The steps recorded so far are kept.
 *
 * The same wrapper runs a check of an exercise (`wrapPythonCodeWithCheck`). A check counts its steps
 * as a trace does, so an endless loop ends at the same limit, but it records none of them.
 *
 * sys.settrace is not used because it changes the program: after each event Python 3.12
 * writes the locals back to the frame, and up to at least 3.12.7 (Pyodide's version) that
 * sets the variable of a module-level comprehension to None, so correct code fails.
 */

import { slotKey } from '../../../shared/snapshot';
import type { HeapObject, StackFrame } from '../../../shared/snapshot';
import {
  DEFAULT_MAX_STEPS,
  MAX_HEAP_OBJECTS,
  MAX_SLOTS,
  MAX_STRING_LENGTH,
  MORE_SLOTS,
} from '../tracer';
import type { Step } from '../tracer';
import type { CheckValue, SandboxCheck } from '../exercises/types';

/** For embedding in Python source: base64 needs no escaping, whatever the text holds. */
const encode = (text: string): string => btoa(unescape(encodeURIComponent(text)));

/** One check of an exercise, for the wrapper: the function to call, and what it must return */
export interface PythonCheck extends Pick<SandboxCheck, 'args' | 'expected' | 'anyOrder'> {
  /** The name of the function the check calls */
  entry: string;
}

/**
 * Generate the Python instrumentation wrapper that uses sys.monitoring.
 *
 * The wrapper:
 * 1. Registers callbacks that fire on every line, call and return
 * 2. Captures the call stack, its variables, the objects they reach, and line numbers
 * 3. Filters out Pyodide internals (exec frames, importlib, etc.)
 * 4. Stores one record per line, and each frame or object once for as long as it does not change
 * 5. Stops the run when it would take more than `maxSteps` records
 * 6. Leaves the recording, as JSON, and how the run ended (a `TraceOutcome`) in globals
 */
export function wrapPythonCodeWithTrace(
  userCode: string,
  maxSteps: number = DEFAULT_MAX_STEPS
): string {
  return `${wrapperSource(userCode, maxSteps, false)}${RUN_TRACED}`;
}

/**
 * Generate the wrapper that runs one check: the learner's code, then a call of its entry function
 * whose result is compared here, in Python. It leaves a `PythonCheckReport`, as JSON, in the
 * global `_check_report`.
 *
 * The values are compared as Python's `==` does, so a list is not a tuple and 2.0 is 2, except
 * that True is not 1 and False is not 0.
 */
export function wrapPythonCodeWithCheck(
  userCode: string,
  check: PythonCheck,
  maxSteps: number = DEFAULT_MAX_STEPS
): string {
  const plain: { [key: string]: CheckValue } = {
    entry: check.entry,
    args: check.args,
    expected: check.expected,
    anyOrder: check.anyOrder,
  };
  // A watched check has one step more, the line with the call. With that step kept free, a call
  // that passes its check can always be watched to its end
  return `${wrapperSource(userCode, maxSteps - 1, true)}
_check = json.loads(base64.b64decode('${encode(JSON.stringify(plain))}').decode('utf-8'))
${RUN_CHECK}`;
}

/** What a trace and a check share: the callbacks, the step limit, and the learner's code. */
function wrapperSource(userCode: string, maxSteps: number, onlyCount: boolean): string {
  return `
import sys
import json
import base64
import collections
import enum
import itertools
import types

_records = []
_entities = []
_latest = {}
_ids = {}
_id_count = itertools.count(1)
_call_stack = []
_stopped = [False]
_line_tables = {}
_MAX_STEPS = ${maxSteps}
# A check only needs to know how many steps there were
_ONLY_COUNT = ${onlyCount ? 'True' : 'False'}
_MAX_SLOTS = ${MAX_SLOTS}
_MAX_TEXT = ${MAX_STRING_LENGTH}
_MAX_KEY = 12
_MAX_OBJECTS = ${MAX_HEAP_OBJECTS}
_TRACE_FILE = '<user_code>'
# Library types whose text says more than their name
_VALUE_MODULES = ('datetime', 'decimal', 'fractions', 'uuid')

class _StepLimit(BaseException):
    pass

def _is(val, kind):
    # Not isinstance: that may ask the object itself, through a __class__ property
    return issubclass(type(val), kind)

def _is_learners(val):
    return type(val).__dict__.get('__module__') == '__main__' and not _is(val, type)

def _cut(text, limit):
    return text if len(text) <= limit else text[:limit] + '…'

def _quoted(shown, was_cut):
    return shown[:-1] + '…' + shown[-1] if was_cut else shown

def _is_heap_object(val):
    if _is(val, enum.Enum):
        return False
    return _is(val, (list, tuple, dict, set, frozenset, collections.deque, BaseException,
                     types.SimpleNamespace)) or (
        _is_learners(val) and not _is(val, (str, int, float, complex, bytes, bytearray)))

def _text(val, limit=_MAX_TEXT):
    # A plain value as Python writes it. The base types' own methods, never the learner's
    if val is None or val is True or val is False:
        return str(val)
    if _is(val, enum.Enum):
        return type(val).__name__ + '.' + str(object.__getattribute__(val, '_name_'))
    if _is(val, str):
        return _quoted(repr(str.__getitem__(val, slice(limit))), str.__len__(val) > limit)
    if _is(val, int):
        bits = int.bit_length(val)
        # Writing a huge number out is slow, and past 4300 digits it is an error
        return _cut(int.__repr__(val), limit) if bits < 10000 else f'<int of {bits} bits>'
    if _is(val, float):
        return float.__repr__(val)
    if _is(val, complex):
        return complex.__repr__(val)
    if _is(val, bytes):
        return _quoted(repr(bytes.__getitem__(val, slice(limit))), bytes.__len__(val) > limit)
    if type(val) is range:
        return repr(val)
    if _is(val, types.ModuleType):
        return f"<module {types.ModuleType.__getattribute__(val, '__name__')}>"
    if _is(val, type):
        return f"<class {type.__getattribute__(val, '__name__')}>"
    if type(val) in (types.FunctionType, types.BuiltinFunctionType):
        return f'<function {val.__name__}>'
    if type(val).__module__ in _VALUE_MODULES:
        return _cut(str(val), limit)
    return f'<{type(val).__name__}>'

def _key_text(key, index):
    if type(key) is tuple and len(key) <= 4 and not any(map(_is_heap_object, key)):
        inside = ', '.join(_text(part, _MAX_KEY) for part in key)
        return f'({inside},)' if len(key) == 1 else f'({inside})'
    return f'[{index}]' if _is_heap_object(key) else _text(key, _MAX_KEY)

def _attributes(val):
    # What an instance holds itself: its __slots__, then its __dict__
    for cls in type(val).__mro__:
        if '__slots__' in cls.__dict__:
            for name, member in cls.__dict__.items():
                if type(member) is types.MemberDescriptorType:
                    try:
                        yield name, member.__get__(val)
                    except AttributeError:
                        pass
    try:
        own = object.__getattribute__(val, '__dict__')
    except AttributeError:
        return
    if type(own) is dict:
        yield from ((str(name), item) for name, item in own.items())

def _field_names(val):
    for cls in type(val).__mro__:
        if '_fields' in cls.__dict__:
            return cls.__dict__['_fields']
    return None

def _contents(val):
    # The kind of heap object, and the name and value of everything it holds
    if _is(val, list):
        return 'array', enumerate(list.__iter__(val))
    if _is(val, tuple):
        fields = _field_names(val)
        if fields:
            return 'object', zip(fields, tuple.__iter__(val))
        return 'array', enumerate(tuple.__iter__(val))
    if _is(val, collections.deque):
        return 'array', enumerate(collections.deque.__iter__(val))
    if _is(val, (set, frozenset)):
        base = set if _is(val, set) else frozenset
        return 'object', enumerate(base.__iter__(val))
    if _is(val, dict):
        # An OrderedDict keeps an order of its own
        base = collections.OrderedDict if _is(val, collections.OrderedDict) else dict
        pairs = ((_key_text(k, i), v) for i, (k, v) in enumerate(base.items(val)))
        return 'object', itertools.chain(pairs, _attributes(val) if _is_learners(val) else ())
    if _is(val, BaseException):
        args = ((f'args[{i}]', arg) for i, arg in enumerate(BaseException.args.__get__(val)))
        return 'object', itertools.chain(args, _attributes(val))
    return 'object', _attributes(val)

class _Heap:
    """The objects one step reaches, each with the id it had on the step before."""

    def __init__(self):
        self.ids = {}
        self.found = []

    def slot(self, name, val):
        if not _is_heap_object(val):
            try:
                return {'name': name, 'value': _text(val)}
            except Exception:
                # Such as an enum member whose __new__ has not finished
                return {'name': name, 'value': f'<{type(val).__name__}>'}
        key = (id(val), id(type(val)))
        if key not in self.ids:
            self.ids[key] = _ids.get(key) or next(_id_count)
            self.found.append((self.ids[key], val))
        return {'name': name, 'refId': f'o{self.ids[key]}'}

    def slots(self, pairs):
        slots = []
        names = set()
        more = 0
        for index, (name, val) in enumerate(pairs):
            if index >= _MAX_SLOTS:
                more += 1
                continue
            name = str(name)
            # A slot is known by its name: two long keys may have been cut to the same text
            if name in names:
                name = f'{name} [{index}]'
            names.add(name)
            slots.append(self.slot(name, val))
        if more:
            slots.append({'name': '${MORE_SLOTS}', 'value': f'+{more} more'})
        return slots

    def objects(self):
        # Reads what was found, which finds more. The list grows while it is walked
        objects = []
        for number, val in self.found:
            if len(objects) == _MAX_OBJECTS:
                return objects, True
            kind = 'object'
            try:
                kind, pairs = _contents(val)
                slots = self.slots(pairs)
            except Exception:
                slots = []
            objects.append((number, {
                'id': f'o{number}',
                'label': type(val).__name__,
                'kind': kind,
                'slots': slots,
                'state': 'live'
            }))
        return objects, False

def _store(entity):
    # The index of the entity: the one it already has while it does not change
    index = _latest.get(entity['id'])
    if index is None or _entities[index] != entity:
        index = _latest[entity['id']] = len(_entities)
        _entities.append(entity)
    return index

def _variables(frame):
    # Functions and classes are left out, but not an instance that can be called
    return [(name, val) for name, val in frame.f_locals.items()
            if name[0] not in '_.' and (_is_learners(val) or not callable(val))]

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

class _Call:
    def __init__(self, code, frame):
        self.name = 'global' if code.co_name == '<module>' else code.co_name
        self.frame = frame
        # The entity of a frame that cannot change while it waits, once it is known
        self.settled = None
        self.can_settle = not (code.co_name == '<module>' or code.co_cellvars or code.co_freevars)

def _on_enter(code, *_):
    if _is_traced(code):
        _call_stack.append(_Call(code, sys._getframe(1)))

def _on_leave(code, *_):
    if _is_traced(code) and _call_stack:
        _call_stack.pop()
        if _call_stack:
            _call_stack[-1].settled = None

def _record(frame, line):
    global _ids
    if len(_records) >= _MAX_STEPS:
        _stopped[0] = True
        # A generator the stop leaves behind is closed: its finally block is not the learner's error
        sys.unraisablehook = lambda *_: None
        raise _StepLimit
    if _ONLY_COUNT:
        _records.append(None)
        return
    heap = _Heap()
    frames = []
    calls = _call_stack or [_Call(frame.f_code, frame)]
    top = len(calls) - 1
    for depth, call in enumerate(calls):
        if depth == top:
            call.settled = None
        if call.settled is None:
            slots = heap.slots(_variables(call.frame))
            index = _store({'id': f'frame-{depth}', 'name': call.name, 'slots': slots})
            # Holds plain values only and nobody else can set them: a deep recursion stays fast
            if depth < top and call.can_settle and not any('refId' in slot for slot in slots):
                call.settled = index
        else:
            index = call.settled
        frames.append(index)
    objects, truncated = heap.objects()
    _ids = heap.ids
    _records.append({
        'line': line,
        'frames': frames,
        'objects': [_store(entity) for _, entity in sorted(objects, key=lambda pair: pair[0])],
        'truncated': truncated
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

def _start_monitoring():
    _mon.set_events(_TOOL, sum(_CALLBACKS))

def _stop_monitoring():
    sys.unraisablehook = _unraisable_hook
    _mon.set_events(_TOOL, _events.NO_EVENTS)
    for event in _CALLBACKS:
        _mon.register_callback(_TOOL, event, None)
    _mon.free_tool_id(_TOOL)

_user_code = base64.b64decode('${encode(userCode)}').decode('utf-8')
# A namespace of its own, so that the wrapper's imports are not the learner's variables
_namespace = {'__name__': '__main__'}
_unraisable_hook = sys.unraisablehook
_mon.use_tool_id(_TOOL, 'playground')
for _event, _callback in _CALLBACKS.items():
    _mon.register_callback(_TOOL, _event, _callback)
`;
}

/** Runs the learner's code and leaves the recording */
const RUN_TRACED = `
try:
    _compiled = compile(_user_code, _TRACE_FILE, 'exec')
    _start_monitoring()
    exec(_compiled, _namespace)
except BaseException as e:
    # Once the run is stopped, whatever comes out of it is the stop
    if not _stopped[0]:
        if not isinstance(e, Exception):
            raise
        print(f"Error: {e}", file=sys.stderr)
finally:
    _stop_monitoring()

# Make the records, and how the run ended, available to JavaScript
_instrumentation_result = json.dumps({'entities': _entities, 'records': _records})
_instrumentation_outcome = 'step-limit' if _stopped[0] else 'completed'
`;

/** Runs the learner's code, calls the entry function, and leaves the verdict */
const RUN_CHECK = `
import re

_MAX_SHOWN = 10240

def _same(actual, expected):
    # expected is plain data without cycles and the walk follows it, so it ends
    if expected is None or _is(expected, bool):
        return actual is expected
    if _is(expected, (int, float)):
        return _is(actual, (int, float)) and not _is(actual, bool) and actual == expected
    if _is(expected, str):
        return _is(actual, str) and str.__eq__(actual, expected)
    if _is(expected, list):
        return _is(actual, list) and len(actual) == len(expected) and all(
            _same(*pair) for pair in zip(actual, expected))
    return _is(actual, dict) and len(actual) == len(expected) and all(
        key in actual and _same(actual[key], item) for key, item in expected.items())

def _same_in_any_order(actual, expected):
    # The same items, each as many times
    if not _is(actual, list) or not _is(expected, list) or len(actual) != len(expected):
        return False
    left = list(actual)
    for item in expected:
        for index, candidate in enumerate(left):
            if _same(candidate, item):
                del left[index]
                break
        else:
            return False
    return True

def _shown(val):
    # What the function returned, as Python writes it. An address says nothing to a learner
    try:
        text = repr(val)
    except Exception:
        text = f'<{type(val).__name__}>'
    return _cut(text if _is(val, str) else re.sub(' at 0x[0-9a-fA-F]+>', '>', text), _MAX_SHOWN)

def _described(error):
    try:
        text = str(error)
    except BaseException:
        text = ''
    name = type(error).__name__
    return _cut(f'{name}: {text}' if text else name, _MAX_SHOWN)

_called = False
try:
    try:
        _compiled = compile(_user_code, _TRACE_FILE, 'exec')
    except SyntaxError as e:
        _report = {'status': 'syntax-error', 'message': e.msg}
        if e.lineno:
            _report['line'] = e.lineno
    else:
        _start_monitoring()
        exec(_compiled, _namespace)
        _entry = _namespace.get(_check['entry'])
        if callable(_entry):
            _called = True
            _actual = _entry(*_check['args'])
            _compare = _same_in_any_order if _check['anyOrder'] else _same
            _report = {
                'status': 'pass' if _compare(_actual, _check['expected']) else 'fail',
                'actual': _shown(_actual)
            }
        else:
            _report = {'status': 'missing'}
except BaseException as e:
    # SystemExit too: exit() ends the learner's code, not the worker
    _report = {'status': 'threw', 'message': _described(e)}
    if not _called:
        _report['beforeCall'] = True
finally:
    _stop_monitoring()

# Once the run is stopped, whatever came out of it is the stop
if _stopped[0]:
    _report = {'status': 'step-limit'}
_check_report = json.dumps(_report)
`;

/** What the wrapper leaves behind, as JSON */
interface PythonRecording {
  /** Every frame and heap object as it was, once for as long as it did not change */
  entities: (StackFrame | HeapObject)[];
  /** One per step, taken each time a line is about to run */
  records: {
    line: number;
    /** Indices into `entities`, bottom of the stack first. A frame's id is its depth. */
    frames: number[];
    /** Indices into `entities`, in the order the run first reached the objects */
    objects: number[];
    /** True when the frames reach more objects than `MAX_HEAP_OBJECTS` */
    truncated: boolean;
  }[];
}

function readRecording(json: string): PythonRecording | null {
  try {
    const parsed = JSON.parse(json) as Partial<PythonRecording> | null;
    return Array.isArray(parsed?.entities) && Array.isArray(parsed.records)
      ? (parsed as PythonRecording)
      : null;
  } catch {
    return null;
  }
}

/** What a step changed in one entity: the slots that are new or hold something else */
function changedSlots(
  before: StackFrame | HeapObject | undefined,
  now: StackFrame | HeapObject
): string[] {
  if (before === now) return [];
  const old = new Map(before?.slots.map((slot) => [slot.name, slot]));
  return now.slots
    .filter((slot) => {
      const was = old.get(slot.name);
      return !was || was.value !== slot.value || was.refId !== slot.refId;
    })
    .map((slot) => slotKey(now.id, slot.name));
}

const lostSlot = (before: StackFrame | HeapObject, now: StackFrame | HeapObject): boolean =>
  before !== now && before.slots.some((old) => now.slots.every((slot) => slot.name !== old.name));

/**
 * Turn the JSON the wrapper produced into steps.
 *
 * A step's focus is what differs from the step before: a new entity, the slots that changed, or
 * the object that lost one.
 */
export function parsePythonSteps(json: string): Step[] {
  const recording = readRecording(json);
  if (!recording) return [];
  const { entities, records } = recording;

  let previous = new Map<string, StackFrame | HeapObject>();
  return records.map(({ line, frames: frameAt, objects: objectAt, truncated }) => {
    const frames = frameAt.map((index) => entities[index] as StackFrame);
    const objects = objectAt.map((index) => entities[index] as HeapObject);

    const focus: string[] = [];
    for (const frame of frames) {
      if (!previous.has(frame.id)) focus.push(frame.id);
      focus.push(...changedSlots(previous.get(frame.id), frame));
    }
    for (const object of objects) {
      const before = previous.get(object.id);
      // A new object is its own focus, and so is one that lost a slot: nothing is left to point at
      if (!before || lostSlot(before, object)) focus.push(object.id);
      if (before) focus.push(...changedSlots(before, object));
    }
    previous = new Map([...frames, ...objects].map((entity) => [entity.id, entity]));

    return {
      snapshot: { frames, objects },
      line,
      lineIsNext: true,
      focus,
      kind: 'statement',
      consoleLength: 0,
      truncated,
    };
  });
}
