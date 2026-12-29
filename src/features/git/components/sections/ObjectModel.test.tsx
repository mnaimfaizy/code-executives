import { createHash } from 'node:crypto';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ObjectModel from './ObjectModel';

/** Git's own rule: SHA-1 of the type, the size, a zero byte and the content. */
const gitId = (type: string, content: Buffer | string) => {
  const body = Buffer.from(content);
  return createHash('sha1')
    .update(Buffer.concat([Buffer.from(`${type} ${body.length}\0`), body]))
    .digest('hex');
};

const treeId = (entries: { mode: string; name: string; id: string }[]) =>
  gitId(
    'tree',
    Buffer.concat(
      entries.flatMap(({ mode, name, id }) => [
        Buffer.from(`${mode} ${name}\0`),
        Buffer.from(id, 'hex'),
      ])
    )
  );

const PERSON = 'John Doe <john@example.com> 1767225600 +0000';

// One small repository: hello.txt, src/hi.txt, a first commit and an annotated tag on it.
const blob = gitId('blob', 'hello world\n');
const src = treeId([{ mode: '100644', name: 'hi.txt', id: gitId('blob', 'hello\n') }]);
const tree = treeId([
  { mode: '100644', name: 'hello.txt', id: blob },
  { mode: '40000', name: 'src', id: src },
]);
const commit = gitId(
  'commit',
  `tree ${tree}\nauthor ${PERSON}\ncommitter ${PERSON}\n\nInitial commit\n`
);
const tag = gitId(
  'tag',
  `object ${commit}\ntype commit\ntag v1.0.0\ntagger ${PERSON}\n\nRelease v1.0.0\n`
);

const short = (id: string) => `${id.slice(0, 7)}...`;

describe('ObjectModel examples', () => {
  it.each([
    ['Blob', blob, 'hello world'],
    ['Tree', tree, `100644 blob ${short(blob)} hello.txt\n040000 tree ${short(src)} src`],
    ['Commit', commit, `tree ${short(tree)}\nauthor ${PERSON}\ncommitter ${PERSON}`],
    ['Tag', tag, `object ${short(commit)}\ntype commit\ntag v1.0.0\ntagger ${PERSON}`],
  ])('%s shows the id that Git gives this content', (name, id, content) => {
    render(<ObjectModel />);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name} Stores`) }));

    const hash = screen.getByRole('heading', { name: 'Object Hash' }).parentElement;
    const structure = screen.getByRole('heading', { name: 'Content Structure' }).parentElement;
    expect(hash).toHaveTextContent(id);
    expect(structure?.querySelector('pre')?.textContent).toContain(content);
  });

  it('hashes the text it shows, with the zero byte and the line break written out', () => {
    render(<ObjectModel />);
    expect(screen.getByText('blob 12\\0hello world\\n')).toBeInTheDocument();
    expect(screen.getAllByText(blob)).toHaveLength(2);
  });
});
