import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronDown, BookOpen } from 'lucide-react';
import BackToSiteLink from './BackToSiteLink';
import LanguagePicker from '../editor/LanguagePicker';
import ExecutionController from '../execution/ExecutionController';
import LensSelector from '../visualizations/LensSelector';
import ExerciseMenu from '../exercises/ExerciseMenu';
import { examples, labelWithinSource, type Example } from '../../utils/examples';
import type { Exercise } from '../../exercises/types';
import type { ExerciseGroup } from '../../exercises/exercises';
import type { PlaygroundLanguage, VisualizationLens, ExecutionState } from '../../types';

interface PlaygroundToolbarProps {
  language: PlaygroundLanguage;
  onLanguageChange: (lang: PlaygroundLanguage) => void;
  activeLens: VisualizationLens;
  onLensChange: (lens: VisualizationLens) => void;
  /** False when the lenses are chosen elsewhere: in a narrow window, in the Trace tab */
  showLens?: boolean;
  instrumentedMode: boolean;
  onInstrumentedModeChange: (on: boolean) => void;
  executionState: ExecutionState;
  onRun: () => void;
  onStop: () => void;
  onReset: () => void;
  onLoadExample: (example: Example) => void;
  /** The exercises, grouped by level, for the Exercises menu */
  exerciseGroups: ExerciseGroup[];
  /** Ids of the exercises this viewer has passed */
  passedExerciseIds: ReadonlySet<string>;
  /** The open exercise, if any */
  activeExerciseId: string | null;
  onOpenExercise: (exercise: Exercise) => void;
  onOpenSettings: () => void;
}

interface ExampleGroup {
  /** Null for the stories' programs, which lead the menu under no heading */
  heading: string | null;
  examples: Example[];
}

/**
 * The Examples menu in groups, by where each example comes from: the stories' programs first,
 * then the standalone programs, then each section's samples under that section's label.
 */
function groupExamples(list: Example[]): ExampleGroup[] {
  const stories = list.filter((example) => example.source?.kind === 'story');
  const standalone = list.filter((example) => !example.source);
  const sections = new Map<string, Example[]>();
  for (const example of list) {
    if (example.source?.kind !== 'section') continue;
    const heading = `Section: ${example.source.label}`;
    sections.set(heading, [...(sections.get(heading) ?? []), example]);
  }
  return [
    { heading: null, examples: stories },
    { heading: 'Programs', examples: standalone },
    ...[...sections].map(([heading, examples]) => ({ heading, examples })),
  ].filter((group) => group.examples.length > 0);
}

const PlaygroundToolbar: React.FC<PlaygroundToolbarProps> = ({
  language,
  onLanguageChange,
  activeLens,
  onLensChange,
  showLens = true,
  instrumentedMode,
  onInstrumentedModeChange,
  executionState,
  onRun,
  onStop,
  onReset,
  onLoadExample,
  exerciseGroups,
  passedExerciseIds,
  activeExerciseId,
  onOpenExercise,
  onOpenSettings,
}) => {
  const [exampleMenuOpen, setExampleMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the menu on a press outside (a pointer event: iOS sends no mouse event for a tap on
  // something that is not a control)
  useEffect(() => {
    if (!exampleMenuOpen) return;
    const handler = (e: PointerEvent): void => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExampleMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, [exampleMenuOpen]);

  // Close on Escape
  const handleMenuKeyDown = useCallback((e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') {
      setExampleMenuOpen(false);
    }
  }, []);

  const exampleGroups = groupExamples(examples.filter((s) => s.language === language));
  const otherLanguageExamples = examples.filter((s) => s.language !== language);

  const renderHeading = (heading: string): React.ReactNode => (
    <div
      className="px-3 py-1.5 text-[10px] uppercase tracking-wider"
      style={{ color: 'var(--pg-text-muted)', background: 'var(--pg-bg-tertiary)' }}
      aria-hidden="true"
    >
      {heading}
    </div>
  );

  const renderOption = (example: Example, otherLanguage = false): React.ReactNode => (
    <button
      key={example.id}
      role="option"
      aria-selected={false}
      onClick={() => {
        onLoadExample(example);
        setExampleMenuOpen(false);
      }}
      className="w-full text-left px-3 py-2 transition-colors duration-100"
      style={{
        borderBottom: '1px solid var(--pg-border)',
        color: otherLanguage ? 'var(--pg-text-muted)' : 'var(--pg-text-primary)',
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.background = 'var(--pg-bg-surface-hover)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.background = 'transparent';
      }}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium">
        {/* Under its section's heading an example goes by its own name */}
        <span>{labelWithinSource(example)}</span>
        {otherLanguage && (
          <span
            className="px-1 py-0.5 rounded text-[9px]"
            style={{ background: 'var(--pg-bg-tertiary)' }}
          >
            {example.language}
          </span>
        )}
      </div>
      <div
        className="text-[10px] mt-0.5"
        style={otherLanguage ? undefined : { color: 'var(--pg-text-muted)' }}
      >
        {example.description}
      </div>
    </button>
  );

  return (
    // Below 2xl the lens, the examples and the exercises move to a second row, so the first row
    // (with Run at its end) always fits; from 2xl everything is one row. Below md the Trace
    // switch moves down too, and the title and the run's outcome are left out of the first row.
    <div
      className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-2 py-1.5 shrink-0 md:gap-x-3 md:px-4 2xl:flex-nowrap"
      style={{
        minHeight: 'var(--pg-toolbar-height)',
        borderBottom: '1px solid var(--pg-border)',
        background: 'var(--pg-bg-toolbar-translucent)',
        backdropFilter: 'blur(10px)',
      }}
    >
      <BackToSiteLink />

      <div className="hidden items-center gap-2 shrink-0 md:flex">
        <div className="w-2 h-2 rounded-full" style={{ background: 'var(--pg-accent-green)' }} />
        <span
          className="text-sm font-semibold tracking-wide"
          style={{ color: 'var(--pg-text-primary)' }}
        >
          Playground
        </span>
      </div>

      {/* Separator */}
      <div
        className="hidden w-px h-5 md:block"
        style={{ background: 'var(--pg-border)' }}
        aria-hidden="true"
      />

      {/* Language picker */}
      <LanguagePicker language={language} onLanguageChange={onLanguageChange} />

      {/* Starts the second row below md */}
      <div className="order-last basis-full md:hidden" aria-hidden="true" />

      {/* Trace toggle */}
      <label
        className="order-last md:order-none flex items-center gap-1.5 text-xs cursor-pointer select-none shrink-0"
        style={{ color: 'var(--pg-text-secondary)' }}
      >
        <input
          type="checkbox"
          checked={instrumentedMode}
          onChange={(e) => onInstrumentedModeChange(e.target.checked)}
          className="accent-blue-500"
        />
        <span>Trace</span>
      </label>

      {/* Lens, examples and exercises: a row of their own below 2xl, shared with Trace below md */}
      <div className="order-last flex items-center gap-2 min-w-0 md:basis-full md:gap-3 2xl:order-none 2xl:basis-auto">
        {/* Separator */}
        <div
          className="hidden w-px h-5 2xl:block"
          style={{ background: 'var(--pg-border)' }}
          aria-hidden="true"
        />

        {/* Lens selector */}
        {showLens && (
          <>
            <LensSelector activeLens={activeLens} onLensChange={onLensChange} />

            {/* Separator */}
            <div
              className="w-px h-5"
              style={{ background: 'var(--pg-border)' }}
              aria-hidden="true"
            />
          </>
        )}

        {/* Examples dropdown: as wide as the toolbar below md */}
        <div ref={menuRef} className="md:relative" onKeyDown={handleMenuKeyDown}>
          <button
            onClick={() => setExampleMenuOpen((prev) => !prev)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors duration-150"
            style={{
              color: 'var(--pg-text-secondary)',
              border: '1px solid var(--pg-border)',
              background: exampleMenuOpen ? 'var(--pg-bg-surface-hover)' : 'transparent',
            }}
            aria-haspopup="listbox"
            aria-expanded={exampleMenuOpen}
          >
            <BookOpen size={13} />
            <span>Examples</span>
            <ChevronDown
              size={12}
              className={`transition-transform duration-150 ${exampleMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {exampleMenuOpen && (
            <div
              role="listbox"
              aria-label="Examples"
              className="absolute top-full left-2 right-2 mt-1 max-h-[70dvh] md:left-0 md:right-auto md:w-72 overflow-y-auto rounded-lg shadow-xl z-50"
              style={{
                border: '1px solid var(--pg-border)',
                background: 'var(--pg-bg-secondary)',
              }}
            >
              {exampleGroups.length > 0 ? (
                exampleGroups.map((group) =>
                  group.heading === null ? (
                    <React.Fragment key="stories">
                      {group.examples.map((example) => renderOption(example))}
                    </React.Fragment>
                  ) : (
                    <div key={group.heading} role="group" aria-label={group.heading}>
                      {renderHeading(group.heading)}
                      {group.examples.map((example) => renderOption(example))}
                    </div>
                  )
                )
              ) : (
                <div className="px-3 py-3 text-xs" style={{ color: 'var(--pg-text-muted)' }}>
                  No examples for this language yet.
                </div>
              )}

              {/* Show other languages' examples as dimmed */}
              {otherLanguageExamples.length > 0 && (
                <div role="group" aria-label="Other Languages">
                  {renderHeading('Other Languages')}
                  {otherLanguageExamples.map((example) => renderOption(example, true))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Exercises menu */}
        <ExerciseMenu
          groups={exerciseGroups}
          passedIds={passedExerciseIds}
          activeId={activeExerciseId}
          onOpenExercise={onOpenExercise}
        />
      </div>

      <div className="flex-1" />

      {/* Settings gear */}
      <button
        onClick={onOpenSettings}
        className="p-1.5 max-md:p-3 rounded-md transition-colors duration-150 shrink-0"
        style={{ color: 'var(--pg-text-muted)' }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.color = 'var(--pg-text-primary)';
          (e.currentTarget as HTMLElement).style.background = 'var(--pg-bg-surface-hover)';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.color = 'var(--pg-text-muted)';
          (e.currentTarget as HTMLElement).style.background = 'transparent';
        }}
        aria-label="Playground settings"
        title="Settings"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </button>

      {/* Execution controls */}
      <ExecutionController
        executionState={executionState}
        onRun={onRun}
        onStop={onStop}
        onReset={onReset}
      />
    </div>
  );
};

export default PlaygroundToolbar;
