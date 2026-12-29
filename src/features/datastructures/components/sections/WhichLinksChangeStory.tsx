import React from 'react';
import StoryShell from '../../../../shared/components/viz/StoryShell';
import TryInPlaygroundLink from '../../../../shared/components/viz/TryInPlaygroundLink';
import WhichLinksChange2D from '../visualizations/2d/tree/WhichLinksChange2D';
import {
  EXCERPT_LINES,
  STORY_BEATS,
  STORY_CODE,
  excerptFor,
} from '../../utils/whichLinksChangeStory';

const AVL_TREES_HREF = '/datastructures?section=AVL%20Trees';

/** The Which Links Change? story: insert and delete in a binary search tree. 2D only. */
const WhichLinksChangeStory: React.FC = () => (
  <StoryShell
    name="Which links change"
    title="Which Links Change? Insert and delete in a binary search tree"
    intro="`left`, `right` and `root` are links to nodes. Watch which of them change when a key is inserted or deleted."
    beats={STORY_BEATS}
    code={STORY_CODE}
    excerpt={{ of: excerptFor, lines: EXCERPT_LINES, noCall: 'The program’s calls' }}
    draw={(beat, orientation) => <WhichLinksChange2D beat={beat} orientation={orientation} />}
  >
    <p className="rounded-lg border-l-4 border-indigo-500 bg-white p-3 text-slate-900">
      Inserting a key, or deleting a node with at most one child, changes one existing link.
      Deleting a node with two children changes a few links, but most of the tree stays where it is.
    </p>
    <p>
      This code moves the node with the next larger key. Some libraries, such as Java’s{' '}
      <code>TreeMap</code>, copy that key and its value into the deleted node’s place instead, and
      then remove the other node.
    </p>
    <p>
      If you insert keys in sorted order into this kind of tree, it becomes a chain with one node on
      each level.{' '}
      <a
        href={AVL_TREES_HREF}
        className="font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-900"
      >
        AVL Trees
      </a>{' '}
      shows a tree that keeps itself balanced.
    </p>
    <TryInPlaygroundLink example="which-links-change-story" lens="stack-heap">
      step through <code>insert</code> and <code>remove</code>. Then change <code>remove(40)</code>{' '}
      to <code>remove(60)</code>, and see how many links change.
    </TryInPlaygroundLink>
  </StoryShell>
);

export default WhichLinksChangeStory;
