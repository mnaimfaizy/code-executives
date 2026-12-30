/**
 * StepTable — What a lens draws of one step, as tables: the frames, and the heap objects or the
 * queues. It is made from the same snapshot as the drawing, so the two always agree.
 */

import React from 'react';
import { getReachable, slotKey } from '../../../../shared/snapshot';
import type { HeapObject, Slot, Snapshot, StackFrame } from '../../../../shared/snapshot';
import {
  QUEUE_REGIONS,
  entrySource,
  type QueueRegion,
} from '../../../../shared/components/viz/eventloop/layout';
import type { RunningEntry } from '../../../../shared/components/viz/eventloop/types';
import { objectName, slotName, slotValue } from './stepWords';

interface StepTableProps {
  /** For the lens's button, which names what it opens */
  id: string;
  /** From `useStepTable`: brings the table into view when the learner opens it */
  regionRef: React.Ref<HTMLDivElement>;
  /** What the lens draws, which can be less than the step holds. Null when it draws nothing. */
  snapshot: Snapshot | null;
  /** What the step changed: entity ids and slot keys */
  focus: readonly string[];
  /** The region beside the call stack. `stack` is a trace without queues: the frames alone. */
  shows: 'heap' | 'queues' | 'stack';
  /** Entries each region leaves out of the drawing */
  more?: Record<QueueRegion, number>;
  /** The entry whose callback is on the stack */
  running?: RunningEntry;
  /** False when the table must not say which entry runs next. Default: its caption does. */
  markNext?: boolean;
}

const REGION_NAMES: Record<QueueRegion, string> = {
  microtasks: 'Microtask queue',
  tasks: 'Task queue',
  timers: 'Timers',
};

const CELL = 'border-t border-[#2a2a4e] px-2 py-1 text-left align-top';
const NAME = `${CELL} font-semibold text-[#e0e0ff]`;
const VALUE = `${CELL} break-words text-[#e0e0ff]`;
const HEAD = 'px-2 py-1 text-left font-medium text-[#b8b8e0]';

/** Marks what the step changed. The drawing's spotlight, said in a word. */
const Changed: React.FC<{ on: boolean }> = ({ on }) =>
  on ? (
    <>
      {/* A real space: a margin alone would have a screen reader say "mainchanged" */}{' '}
      <span className="rounded bg-indigo-600 px-1 font-sans text-[10px] font-semibold text-white">
        changed
      </span>
    </>
  ) : null;

const Table: React.FC<{ caption: string; heads: string[]; children: React.ReactNode }> = ({
  caption,
  heads,
  children,
}) => (
  <table className="mb-3 w-full table-fixed border-collapse font-mono text-xs last:mb-0">
    <caption className="px-2 py-1 text-left font-sans text-xs font-semibold text-[#e0e0ff]">
      {caption}
    </caption>
    <thead>
      <tr>
        {heads.map((head) => (
          <th key={head} scope="col" className={HEAD}>
            {head}
          </th>
        ))}
      </tr>
    </thead>
    {children}
  </table>
);

const Empty: React.FC<{ children: string }> = ({ children }) => (
  <p className="mb-3 px-2 py-1 text-xs text-[#e0e0ff] last:mb-0">{children}</p>
);

/** One frame or object: its name beside a row for each of its slots. */
const Owner: React.FC<{
  owner: StackFrame | HeapObject;
  name: string;
  /** What else the drawing says of it */
  note?: string;
  snapshot: Snapshot;
  focus: readonly string[];
}> = ({ owner, name, note, snapshot, focus }) => {
  const slots: (Slot | null)[] = owner.slots.length > 0 ? owner.slots : [null];
  return (
    <tbody>
      {slots.map((slot, i) => (
        <tr key={slot?.name ?? ''}>
          {i === 0 && (
            <th scope="rowgroup" rowSpan={slots.length} className={`${NAME} break-words`}>
              {name}
              {note && <span className="block font-normal text-[#b8b8e0]">{note}</span>}
              <Changed on={focus.includes(owner.id)} />
            </th>
          )}
          {slot ? (
            <>
              <td className={VALUE}>{slotName(owner, slot)}</td>
              <td className={VALUE}>
                {slotValue(slot, snapshot)}
                <Changed on={focus.includes(slotKey(owner.id, slot.name))} />
              </td>
            </>
          ) : (
            <td colSpan={2} className={`${CELL} text-[#b8b8e0]`}>
              empty
            </td>
          )}
        </tr>
      ))}
    </tbody>
  );
};

const Frames: React.FC<Pick<StepTableProps, 'focus' | 'running'> & { snapshot: Snapshot }> = ({
  snapshot,
  focus,
  running,
}) => {
  const { frames } = snapshot;
  if (frames.length === 0) return <Empty>Call stack: empty</Empty>;
  const role = running?.from === 'microtasks' ? 'microtask' : 'task';
  return (
    <Table caption="Call stack, top frame first" heads={['Frame', 'Variable', 'Value']}>
      {[...frames].reverse().map((frame) => (
        <Owner
          key={frame.id}
          owner={frame}
          name={frame.name}
          note={
            running?.frameId === frame.id ? `running the ${role} ${running.entry.label}` : undefined
          }
          snapshot={snapshot}
          focus={focus}
        />
      ))}
    </Table>
  );
};

const Heap: React.FC<{ snapshot: Snapshot; focus: readonly string[] }> = ({ snapshot, focus }) => {
  if (snapshot.objects.length === 0) return <Empty>Heap: empty</Empty>;
  const reachable = getReachable(snapshot);
  return (
    <Table caption="Heap" heads={['Object', 'Property', 'Value']}>
      {snapshot.objects.map((object) => (
        <Owner
          key={object.id}
          owner={object}
          name={objectName(object)}
          // As in the drawing: `marked` is held by a frame that is not drawn
          note={object.state === 'live' && !reachable.has(object.id) ? 'unreachable' : undefined}
          snapshot={snapshot}
          focus={focus}
        />
      ))}
    </Table>
  );
};

const Queues: React.FC<
  Pick<StepTableProps, 'focus' | 'more' | 'markNext'> & { snapshot: Snapshot }
> = ({ snapshot, focus, more, markNext = true }) => (
  <Table
    caption={markNext ? 'Queues and timers, first to run first' : 'Queues and timers'}
    heads={['Region', 'Callback', 'From']}
  >
    {QUEUE_REGIONS.map((region) => {
      const entries = snapshot[region] ?? [];
      const hidden = more?.[region] ?? 0;
      const rows = Math.max(1, entries.length + (hidden > 0 ? 1 : 0));
      const name = (
        <th scope="rowgroup" rowSpan={rows} className={NAME}>
          {REGION_NAMES[region]}
        </th>
      );
      return (
        <tbody key={region}>
          {entries.map((entry, i) => (
            <tr key={entry.id}>
              {i === 0 && name}
              <td className={VALUE}>
                {entry.label}
                <Changed on={focus.includes(entry.id)} />
              </td>
              <td className={VALUE}>{entrySource(entry)}</td>
            </tr>
          ))}
          {(entries.length === 0 || hidden > 0) && (
            <tr>
              {entries.length === 0 && name}
              <td colSpan={2} className={`${CELL} text-[#b8b8e0]`}>
                {hidden > 0 ? `+${hidden} more` : 'empty'}
              </td>
            </tr>
          )}
        </tbody>
      );
    })}
  </Table>
);

const StepTable: React.FC<StepTableProps> = ({
  id,
  regionRef,
  snapshot,
  focus,
  shows,
  more,
  running,
  markNext,
}) => (
  <div
    id={id}
    ref={regionRef}
    role="region"
    aria-label="The step as a table"
    // It scrolls on its own, and by keyboard only when it can hold the focus
    tabIndex={0}
    className="max-h-[50%] min-h-[140px] shrink-0 overflow-y-auto rounded-lg border border-[#2a2a4e] bg-[#12122a] p-1"
  >
    {snapshot ? (
      <>
        <Frames snapshot={snapshot} focus={focus} running={running} />
        {shows === 'heap' && <Heap snapshot={snapshot} focus={focus} />}
        {shows === 'queues' && (
          <Queues snapshot={snapshot} focus={focus} more={more} markNext={markNext} />
        )}
      </>
    ) : (
      <Empty>This step is too large to draw, so it has no table.</Empty>
    )}
  </div>
);

export default StepTable;
