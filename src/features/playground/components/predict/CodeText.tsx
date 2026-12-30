import React from 'react';

/** One line of text with `backticks` for code */
const CodeText: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split('`').map((part, at) =>
      at % 2 === 1 ? (
        <code
          key={at}
          className="rounded px-1 py-0.5 text-[11px] whitespace-pre-wrap"
          style={{ fontFamily: 'var(--pg-font-mono)', background: 'var(--pg-bg-tertiary)' }}
        >
          {part}
        </code>
      ) : (
        <React.Fragment key={at}>{part}</React.Fragment>
      )
    )}
  </>
);

export default CodeText;
