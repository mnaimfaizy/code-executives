import { describe, expect, it } from 'vitest';
import { examples, labelWithinSource } from './examples';
import { parsePlaygroundLink, playgroundHref } from './playgroundLink';
import { PLAYGROUND_CODE as CALL_STACK_RECURSION_CODE } from '../../javascript/utils/callStackRecursionStory';
import { STORY_CODE as EVENT_LOOP_STORY_CODE } from '../../javascript/utils/eventLoopStory';
import { STORY_CODE as GARBAGE_COLLECTION_STORY_CODE } from '../../javascript/utils/garbageCollectionStory';
import {
  PLAYGROUND_CODE as MEMORY_LEAKS_LISTENER_CODE,
  STORY_CODE as MEMORY_LEAKS_LISTENER_STORY_CODE,
} from '../../javascript/utils/memoryLeaksListenerStory';
import { STORY_CODE as STACK_HEAP_STORY_CODE } from '../../javascript/utils/stackHeapStory';
import { STORY_CODE as WHICH_BUCKET_IS_IT_IN_NOW_STORY_CODE } from '../../datastructures/utils/whichBucketIsItInNowStory';
import { STORY_CODE as WHICH_LINKS_CHANGE_STORY_CODE } from '../../datastructures/utils/whichLinksChangeStory';
import { PLAYGROUND_CODE as ONLY_ONE_LOOP_CODE } from '../../bigo/utils/onlyOneLoopStory';
import { sectionSamples } from '../../javascript/utils/sectionSamples';
import {
  getSectionPathByLabel,
  getSectionQueryValue,
  moduleNavigationSections,
} from '../../../shared/constants/moduleNavigation';

/** The stories' examples, in the order the Playground lists them, and the module of each story. */
const STORY_EXAMPLES = [
  ['stack-heap-story', 'javascript'],
  ['event-loop-story', 'javascript'],
  ['garbage-collection-story', 'javascript'],
  ['call-stack-recursion-story', 'javascript'],
  ['memory-leaks-listener-story', 'javascript'],
  ['which-bucket-is-it-in-now-story', 'datastructures'],
  ['which-links-change-story', 'datastructures'],
  ['only-one-loop-story', 'bigo'],
] as const;

const byId = (id: string) => examples.find((example) => example.id === id);

describe('examples', () => {
  it('have unique ids that a Playground link can name', () => {
    const ids = examples.map((example) => example.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(parsePlaygroundLink(playgroundHref({ example: id }).split('?')[1])).toEqual({
        example: id,
      });
    }
  });

  it('no longer hold the Event Loop Demo, which repeated the story and the sections’ samples', () => {
    expect(byId('event-loop-demo')).toBeUndefined();
    expect(examples.some((example) => example.label === 'Event Loop Demo')).toBe(false);
  });

  it('no longer hold the old call stack sample, which the Recursion story replaced', () => {
    expect(byId('js-call-stack')).toBeUndefined();
  });

  it('no longer hold the circular reference sample, which fixed something that is not a leak', () => {
    expect(byId('js-memory-leaks-circular-references')).toBeUndefined();
  });

  it('never hold the Memory Leaks story’s own program, whose listener list no trace can see', () => {
    expect(examples.some(({ code }) => code === MEMORY_LEAKS_LISTENER_STORY_CODE)).toBe(false);
  });

  it('list the stories’ programs first, named as such', () => {
    const stories = examples.slice(0, STORY_EXAMPLES.length);
    expect(stories.map((example) => example.id)).toEqual(STORY_EXAMPLES.map(([id]) => id));
    for (const example of stories) expect(example.label).toMatch(/^Story: /);
    const others = examples.slice(STORY_EXAMPLES.length);
    expect(others.every((example) => example.source?.kind !== 'story')).toBe(true);
  });

  it.each([
    ['stack-heap-story', STACK_HEAP_STORY_CODE, 'stack-heap'],
    ['event-loop-story', EVENT_LOOP_STORY_CODE, 'stack-queues'],
    ['garbage-collection-story', GARBAGE_COLLECTION_STORY_CODE, 'stack-heap'],
    ['call-stack-recursion-story', CALL_STACK_RECURSION_CODE, 'stack-heap'],
    ['memory-leaks-listener-story', MEMORY_LEAKS_LISTENER_CODE, 'stack-heap'],
    ['which-bucket-is-it-in-now-story', WHICH_BUCKET_IS_IT_IN_NOW_STORY_CODE, 'stack-heap'],
    ['which-links-change-story', WHICH_LINKS_CHANGE_STORY_CODE, 'stack-heap'],
    ['only-one-loop-story', ONLY_ONE_LOOP_CODE, 'stack-heap'],
  ])('%s is the program its story gives the Playground, with its lens', (id, code, lens) => {
    const example = byId(id);
    expect(example?.code).toBe(code);
    expect(example?.language).toBe('javascript');
    expect(example?.suggestedLens).toBe(lens);
  });

  it('point a story’s example back at a section that exists', () => {
    const withStory = examples.filter((example) => example.source?.kind === 'story');
    expect(withStory).toHaveLength(STORY_EXAMPLES.length);
    for (const [id, moduleId] of STORY_EXAMPLES) {
      const source = byId(id)?.source;
      // The href is a section's own path. Most modules put the label in it, Big-O a slug.
      const paths = moduleNavigationSections[`/${moduleId}`].flatMap((item) => [
        item.path,
        ...(item.subItems ?? []).map((subItem) => subItem.path),
      ]);
      expect(paths, id).toContain(source!.href);
      expect(source!.label).not.toBe('');
    }
  });
});

describe('examples taken from a JavaScript section', () => {
  const fromSections = examples.filter((example) => example.source?.kind === 'section');

  it('are the sections’ samples, one example each, after every other JavaScript example', () => {
    expect(fromSections.map((example) => example.id)).toEqual(
      sectionSamples.map((sample) => sample.example)
    );
    expect(fromSections.length).toBeGreaterThan(0);
    const firstFromSection = examples.findIndex((example) => example.source?.kind === 'section');
    expect(examples.slice(firstFromSection)).toEqual(fromSections);
  });

  it.each(sectionSamples.map((sample) => [sample.example, sample] as const))(
    '%s carries exactly its section’s code, with its lens',
    (id, sample) => {
      const example = byId(id);
      expect(example?.code).toBe(sample.code);
      expect(example?.language).toBe('javascript');
      expect(example?.suggestedLens).toBe(sample.lens);
      expect(example?.description).toBe(sample.description);
    }
  );

  it.each(sectionSamples.map((sample) => [sample.example, sample] as const))(
    '%s links back to its section, which exists',
    (id, sample) => {
      const source = byId(id)?.source;
      // The label is the sidebar's own and the href is that section's own path
      expect(source?.label).toBe(sample.section);
      expect(getSectionPathByLabel('javascript', sample.section)).not.toBeNull();
      expect(source?.href).toBe(getSectionPathByLabel('javascript', sample.section));
      expect(getSectionQueryValue(source!.href)).toBe(sample.section);
    }
  );

  it('are labelled with their section, and go by their own name under its heading', () => {
    for (const sample of sectionSamples) {
      const example = byId(sample.example)!;
      expect(example.label).toBe(`${sample.section}: ${sample.title}`);
      expect(labelWithinSource(example)).toBe(sample.title);
    }
    expect(labelWithinSource(examples[0])).toBe(examples[0].label);
  });

  it('say what the learner will see and what to change, as the rest of a sentence', () => {
    for (const { tryIt } of sectionSamples) {
      expect(tryIt).toMatch(/^[a-z].*\. Then .*\.$/);
    }
  });
});
