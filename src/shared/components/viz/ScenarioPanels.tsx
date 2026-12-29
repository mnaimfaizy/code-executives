import React, { useEffect, useRef } from 'react';
import { TriangleAlert, Undo2 } from 'lucide-react';
import type { ScenarioCastTag } from './ScenarioGallery';
import type { Accent } from './StoryControls';
import StoryCaption from './StoryCaption';
import { transcriptScrollTop } from './transcriptScroll';
import type { ScenarioPlayback, ScenarioStep } from './useScenarioPlayback';

export interface ScenarioMember extends ScenarioCastTag {
  /** What the member's region is: their copy of the system. */
  copy: string;
}

export type CastStyles = Record<string, { on: string; off: string }>;

/** The name tags above a scenario's picture, the acting member lit, and the beat's time. */
export const ScenarioCast: React.FC<{
  cast: readonly ScenarioMember[];
  beat: ScenarioStep;
  /** Colour classes of each member's tag while acting, and while not. */
  styles: CastStyles;
}> = ({ cast, beat, styles }) => (
  <div
    className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm"
    aria-label="Cast"
  >
    {cast.map((m) => {
      const acting = m.id === beat.actor;
      return (
        <span
          key={m.id}
          data-cast={m.id}
          aria-current={acting ? 'true' : undefined}
          title={m.copy}
          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${
            acting ? styles[m.id].on : styles[m.id].off
          }`}
        >
          {m.name}
          <span className="ml-1 font-normal opacity-80">{m.role}</span>
        </span>
      );
    })}
    <span className="ml-auto font-mono text-xs font-semibold text-slate-700">{beat.time}</span>
  </div>
);

/** One entry of the transcript. A beat has one or more, next to each other. */
export interface TranscriptEntry {
  /** Beat id. */
  beat: string;
  /** Cast id. */
  actor: string;
  time: string;
  command?: string;
  /** What the actor did when there is no command. */
  action?: string;
  output?: string;
}

/** What was typed and printed up to this beat. Scrolls inside its own panel only. */
const Transcript: React.FC<{
  entries: TranscriptEntry[];
  castName: (id: string) => string;
  prompt: string;
}> = ({ entries, castName, prompt }) => {
  const listRef = useRef<HTMLOListElement>(null);
  const currentBeat = entries[entries.length - 1]?.beat;

  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelectorAll<HTMLElement>('[data-current]');
    if (!list || !current?.length) return;
    const lastEntry = current[current.length - 1];
    list.scrollTop = transcriptScrollTop(
      { top: current[0].offsetTop, bottom: lastEntry.offsetTop + lastEntry.offsetHeight },
      list.clientHeight
    );
  }, [entries]);

  return (
    <ol
      ref={listRef}
      aria-label="Transcript"
      className="relative max-h-72 overflow-y-auto lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:max-h-96 rounded-xl border border-slate-700 bg-slate-900 p-3 font-mono text-[12px] leading-5 shadow"
    >
      {entries.map((entry, i) => {
        const current = entry.beat === currentBeat;
        return (
          <li
            key={i}
            data-current={current ? '' : undefined}
            aria-current={current ? 'step' : undefined}
            className={`mb-2 rounded border-l-2 px-2 py-1 last:mb-0 ${
              current ? 'border-amber-400 bg-amber-400/15' : 'border-transparent'
            }`}
          >
            <div className="text-[11px] text-slate-400">
              {entry.time} · {castName(entry.actor)}
            </div>
            {entry.command ? (
              <div className={current ? 'text-amber-100' : 'text-slate-200'}>
                {prompt && <span className="select-none text-emerald-400">{prompt} </span>}
                {entry.command}
              </div>
            ) : (
              <div className={`italic ${current ? 'text-amber-100' : 'text-slate-300'}`}>
                {entry.action}
              </div>
            )}
            {entry.output && (
              <pre className="whitespace-pre-wrap break-words text-slate-400">{entry.output}</pre>
            )}
          </li>
        );
      })}
    </ol>
  );
};

/** Written out whole: Tailwind cannot see built class names. */
const BEAT_TEXT: Record<Accent, string> = {
  indigo: 'text-indigo-600',
  orange: 'text-orange-600',
};

/** An ending with a wrong result differs by its heading and its icon too, not by colour alone. */
const OUTCOME = {
  right: {
    heading: 'Outcome',
    box: 'border-emerald-300 bg-emerald-50',
    text: 'text-emerald-700',
    primary: 'bg-emerald-600 hover:bg-emerald-700',
    secondary: 'border-emerald-600 text-emerald-700 hover:bg-emerald-100',
  },
  wrong: {
    heading: 'Outcome: the result is wrong',
    box: 'border-rose-400 bg-rose-50',
    text: 'text-rose-700',
    primary: 'bg-rose-700 hover:bg-rose-800',
    secondary: 'border-rose-700 text-rose-700 hover:bg-rose-100',
  },
} as const;

export interface ScenarioPanelsProps {
  playback: ScenarioPlayback<ScenarioStep>;
  /** The entries up to and including the current beat's. */
  transcript: TranscriptEntry[];
  cast: readonly ScenarioCastTag[];
  accent: Accent;
  /** Stands before each command: `$` for a shell, empty for SQL. */
  prompt?: string;
  /** Option buttons as high as their text, not at least 44px. */
  compactOptions?: boolean;
}

/** Below a scenario's picture: transcript, caption, and the choice or the outcome. */
export const ScenarioPanels: React.FC<ScenarioPanelsProps> = ({
  playback,
  transcript,
  cast,
  accent,
  prompt = '$',
  compactOptions,
}) => {
  const { beat, index, atChoice, atEnding } = playback;
  const outcome = OUTCOME[beat.outcomeWrong ? 'wrong' : 'right'];
  return (
    <div className="order-2 grid min-w-0 items-start gap-3 lg:grid-cols-2">
      <Transcript
        entries={transcript}
        prompt={prompt}
        castName={(id) => cast.find((m) => m.id === id)?.name ?? id}
      />

      <div
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-start-1"
        aria-live="polite"
      >
        <div
          className={`mb-1 text-[11px] font-semibold uppercase tracking-wide ${BEAT_TEXT[accent]}`}
        >
          Beat {index + 1}
        </div>
        <h4 className="mb-2 text-base font-bold text-slate-900">{beat.title}</h4>
        <p className="text-sm leading-relaxed text-slate-700">
          <StoryCaption text={beat.caption} />
        </p>
      </div>

      {atChoice && beat.choice && (
        <div
          className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4 shadow-sm lg:col-start-1"
          role="group"
          aria-label="Choice point"
        >
          <p className="mb-3 text-sm font-bold text-slate-900">{beat.choice.question}</p>
          <div className="flex flex-col gap-2">
            {beat.choice.options.map((o) => (
              <button
                key={o.id}
                type="button"
                data-viz-choice={o.id}
                onClick={() => playback.choose(o.id)}
                className={`rounded-lg border border-amber-300 bg-white px-3 py-2 text-left text-sm font-semibold text-slate-800 transition-colors hover:border-amber-500 hover:bg-amber-100 ${
                  compactOptions ? '' : 'min-h-11'
                }`}
              >
                <StoryCaption text={o.label} />
              </button>
            ))}
          </div>
        </div>
      )}

      {atEnding && beat.outcome && (
        <div
          className={`rounded-xl border-2 ${outcome.box} p-4 shadow-sm lg:col-start-1`}
          role="group"
          aria-label="Outcome"
        >
          <div
            className={`mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide ${outcome.text}`}
          >
            {beat.outcomeWrong && <TriangleAlert className="h-3.5 w-3.5" aria-hidden />}
            {typeof beat.outcomeWrong === 'string'
              ? `Outcome: ${beat.outcomeWrong}`
              : outcome.heading}
          </div>
          <p className="mb-3 text-sm leading-relaxed text-slate-800">
            <StoryCaption text={beat.outcome} />
          </p>
          <button
            type="button"
            onClick={playback.tryOtherPath}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-white transition-colors ${outcome.primary}`}
          >
            <Undo2 className="h-4 w-4" />
            Try the other path
          </button>
          {playback.choicesMade > 1 && (
            <button
              type="button"
              onClick={playback.toFirstChoice}
              className={`mt-2 flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-semibold transition-colors ${outcome.secondary}`}
            >
              <Undo2 className="h-4 w-4" />
              Go back to the first choice
            </button>
          )}
        </div>
      )}
    </div>
  );
};
