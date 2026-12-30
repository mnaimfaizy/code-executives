/**
 * Where the Which Parts Render Again? drawing puts things, its words and its colours. Pure data:
 * no React.
 *
 * The things stand in two columns, one for each call of `Counter`, with one row for each kind.
 * Beside them (on a phone: above them) stand the two components and the page.
 */
import { vizPalette } from '../../../../../shared/viz/palette';
import {
  STORY_BEATS,
  callsOfClick,
  isFocused,
  pageChanges,
  sameTipsElement,
  type MadeThing,
  type StoryBeat,
} from '../../../utils/whichPartsRenderAgainStory';

export type Orientation = 'landscape' | 'portrait';

export interface Point {
  x: number;
  y: number;
}
export interface Box extends Point {
  w: number;
  h: number;
}

/** No text in the drawing is smaller, so `labelPx` for 12 units covers all of it. */
export const FONT = 12;
/** A character of the code font, in Menlo and DejaVu Sans Mono. */
export const MONO_CHAR = 0.6021 * FONT;

/** Baselines of the lines in a box, from its top. */
export const LINES = [16, 33, 50] as const;
/** Text starts this far from a box's left edge. */
export const PAD = 8;
/** From the top of a row to the top of the next one. */
const PITCH = 62;
const THING_H = 42;
/** The button on the page, from the page's top left corner, and the text Tips below it. */
const BUTTON = { x: 8, y: 10, h: 26, baseline: 17 } as const;
const PAGE_TIPS_Y = 64;

interface Layout {
  view: { width: number; height: number };
  counter: Box;
  tips: Box;
  /** The two columns of things. */
  things: { x: readonly [number, number]; w: number; top: number; heading: number };
  page: Box;
  question: Point;
  answer: Point;
  change: Point;
}

const QUESTION = 'Is <Tips /> the same element as last time?';
const HEADING_Y = 15;

export const LAYOUTS: Record<Orientation, Layout> = {
  landscape: {
    view: { width: 590, height: 318 },
    counter: { x: 4, y: 32, w: 122, h: 58 },
    tips: { x: 4, y: 202, w: 122, h: 58 },
    things: { x: [144, 318], w: 136, top: 32, heading: HEADING_Y },
    page: { x: 476, y: 32, w: 110, h: 100 },
    question: { x: 4, y: 286 },
    answer: { x: 4 + QUESTION.length * MONO_CHAR + 14, y: 286 },
    change: { x: 4, y: 308 },
  },
  portrait: {
    view: { width: 410, height: 440 },
    counter: { x: 4, y: 24, w: 122, h: 58 },
    tips: { x: 138, y: 24, w: 122, h: 58 },
    things: { x: [24, 236], w: 150, top: 132, heading: 122 },
    page: { x: 290, y: 24, w: 116, h: 88 },
    question: { x: 4, y: 386 },
    answer: { x: 4, y: 405 },
    change: { x: 4, y: 427 },
  },
};

const P = vizPalette.light;

export const COLORS = {
  ink: P.text.primary,
  inkSoft: P.text.secondary,
  component: { fill: P.frame.fill, stroke: P.frameActive.stroke },
  function: { fill: P.function.fill, stroke: P.function.stroke },
  element: { fill: P.array.fill, stroke: P.array.stroke },
  replaced: { fill: P.region.fill, stroke: P.reference.stroke },
  page: { fill: '#ffffff', stroke: P.reference.stroke, button: '#f1f5f9' },
  link: P.reference.stroke,
  focus: P.focus,
  onFocus: P.text.onFocus,
  marked: '#fef3c7',
} as const;

export const THING_NAMES: Record<MadeThing['kind'], string> = {
  function: 'click function',
  button: 'button element',
  div: 'div element',
  tips: '<Tips /> element',
};

export const callsText = (calls: number): string => `called ${calls} time${calls === 1 ? '' : 's'}`;

/** The third line of `Tips`: what the click did to it, as soon as that is known. */
export function tipsNote(beat: StoryBeat): string | undefined {
  if (callsOfClick(beat).includes('Tips')) return 'called again';
  return sameTipsElement(beat) ? 'not called now' : undefined;
}

export function checkText(beat: StoryBeat): string {
  const same = sameTipsElement(beat);
  if (same === undefined)
    return beat.phase === 'first' ? 'nothing to compare yet' : 'not checked yet';
  return same ? 'yes, the same one' : 'no, a new one';
}

export function changeText(beat: StoryBeat): string {
  if (beat.phase === 'first') return 'everything is new';
  const start = STORY_BEATS.find(({ part }) => part === beat.part)!;
  const [change] = pageChanges(start, beat);
  return change ? `${change.from} becomes ${change.to} in the button` : 'none yet';
}

export interface TextLine extends Point {
  text: string;
}
export interface ComponentBox extends Box {
  id: 'counter' | 'tips';
  lines: string[];
}
export interface ThingBox extends Box {
  thing: MadeThing;
  lines: string[];
}
export interface Link {
  id: string;
  /** From the container to its content; a bend stands between them. */
  points: Point[];
  /** Both ends belong to what the beat is about. */
  lit: boolean;
}

export interface Drawing {
  view: { width: number; height: number };
  headings: TextLine[];
  components: ComponentBox[];
  things: ThingBox[];
  links: Link[];
  page: Box;
  button: Box & { label: TextLine };
  pageTips: TextLine;
  question: TextLine;
  answer: TextLine;
  change: TextLine;
}

const center = ({ x, w }: Box) => x + w / 2;
const bottom = ({ y, h }: Box) => y + h;

/** Neighbours in a column: straight. To the other column: down, then left to the side of the box. */
function route(from: Box, to: Box): Point[] {
  const x = center(from);
  if (from.x !== to.x) {
    const y = to.y + to.h / 2;
    return [
      { x, y: bottom(from) },
      { x, y },
      { x: to.x + to.w, y },
    ];
  }
  return from.y > to.y
    ? [
        { x, y: from.y },
        { x, y: bottom(to) },
      ]
    : [
        { x, y: bottom(from) },
        { x, y: to.y },
      ];
}

export function drawBeat(beat: StoryBeat, orientation: Orientation): Drawing {
  const { view, counter, tips, things, page, question, answer, change } = LAYOUTS[orientation];
  const note = tipsNote(beat);

  const boxes = beat.things.map((thing) => ({
    thing,
    lines: [THING_NAMES[thing.kind], ...(thing.memory ? [thing.memory] : [])],
    x: things.x[thing.cell.col],
    y: things.top + PITCH * thing.cell.row,
    w: things.w,
    h: THING_H,
  }));
  const boxOf = (id: string) => boxes.find(({ thing }) => thing.id === id)!;
  const calls = ([1, 2] as const).filter((call) => beat.things.some((t) => t.call === call));

  const button = { x: page.x + BUTTON.x, y: page.y + BUTTON.y, w: page.w - 2 * BUTTON.x };

  return {
    view,
    headings: [
      { text: 'components', x: counter.x, y: HEADING_Y },
      ...calls.map((call) => ({
        text: `made by call ${call}`,
        x: things.x[call - 1],
        y: things.heading,
      })),
      { text: 'page', x: page.x, y: HEADING_Y },
    ],
    components: [
      {
        id: 'counter',
        ...counter,
        lines: ['Counter', `count ${beat.counter.count}`, callsText(beat.counter.calls)],
      },
      { id: 'tips', ...tips, lines: ['Tips', callsText(beat.tips.calls), ...(note ? [note] : [])] },
    ],
    things: boxes,
    links: beat.things.flatMap((thing) =>
      thing.uses.map((used) => ({
        id: `${thing.id}>${used}`,
        points: route(boxOf(thing.id), boxOf(used)),
        lit: isFocused(beat, thing.id) && isFocused(beat, used),
      }))
    ),
    page,
    button: {
      ...button,
      h: BUTTON.h,
      label: {
        text: `Clicks: ${beat.page.count}`,
        x: button.x + PAD,
        y: button.y + BUTTON.baseline,
      },
    },
    pageTips: { text: 'Tips', x: button.x + PAD, y: page.y + PAGE_TIPS_Y },
    question: { text: QUESTION, ...question },
    answer: { text: checkText(beat), ...answer },
    change: { text: `Change to the page: ${changeText(beat)}`, ...change },
  };
}
