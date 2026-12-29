import { describe, expect, it } from 'vitest';
import { parsePlaygroundLink, playgroundHref } from './playgroundLink';

describe('playgroundHref', () => {
  it('is the bare Playground path for an empty link', () => {
    expect(playgroundHref()).toBe('/playground');
  });

  it('names an example and a lens', () => {
    expect(playgroundHref({ example: 'event-loop-story', lens: 'stack-queues' })).toBe(
      '/playground?example=event-loop-story&lens=stack-queues'
    );
  });

  it('names a step of an example, last', () => {
    expect(playgroundHref({ example: 'event-loop-story', lens: 'stack-queues', step: 7 })).toBe(
      '/playground?example=event-loop-story&lens=stack-queues&step=7'
    );
  });

  it('writes no step without an example to run', () => {
    expect(playgroundHref({ step: 7 })).toBe('/playground');
    expect(playgroundHref({ exercise: 'two-sum', step: 7 })).toBe('/playground?exercise=two-sum');
    expect(playgroundHref({ example: 'a', exercise: 'two-sum', step: 7 })).toBe(
      '/playground?exercise=two-sum'
    );
  });

  it('lets an exercise win over an example', () => {
    expect(playgroundHref({ example: 'a', exercise: 'two-sum' })).toBe(
      '/playground?exercise=two-sum'
    );
  });
});

describe('parsePlaygroundLink', () => {
  it('reads back what playgroundHref wrote', () => {
    const link = { example: 'stack-heap-story', lens: 'stack-heap' } as const;
    expect(parsePlaygroundLink(playgroundHref(link).split('?')[1])).toEqual(link);
    const atStep = { ...link, step: 12 };
    expect(parsePlaygroundLink(playgroundHref(atStep).split('?')[1])).toEqual(atStep);
  });

  it('reads a step as a whole number from 1 up, and leaves anything else out', () => {
    expect(parsePlaygroundLink('?example=a&step=1')).toEqual({ example: 'a', step: 1 });
    expect(parsePlaygroundLink('?example=a&step=2000')).toEqual({ example: 'a', step: 2000 });
    for (const step of ['', '0', '-1', '1.5', '1e3', '007', '%201', 'last', '99999']) {
      expect(parsePlaygroundLink(`?example=a&step=${step}`), step).toEqual({ example: 'a' });
    }
  });

  it('leaves out a step beside an exercise, or with nothing to run', () => {
    expect(parsePlaygroundLink('?exercise=two-sum&step=3')).toEqual({ exercise: 'two-sum' });
    expect(parsePlaygroundLink('?exercise=two-sum&example=a&step=3')).toEqual({
      exercise: 'two-sum',
    });
    expect(parsePlaygroundLink('?step=3&lens=stack-heap')).toEqual({ lens: 'stack-heap' });
  });

  it('reads an exercise and ignores an example beside it', () => {
    expect(parsePlaygroundLink('?exercise=two-sum&example=a')).toEqual({ exercise: 'two-sum' });
  });

  it('leaves out an unknown lens and anything that is not an id', () => {
    expect(parsePlaygroundLink('?example=<script>&lens=heap')).toEqual({});
    expect(parsePlaygroundLink('?example=Has Spaces')).toEqual({});
  });

  it('is empty for an empty query', () => {
    expect(parsePlaygroundLink('')).toEqual({});
  });
});
