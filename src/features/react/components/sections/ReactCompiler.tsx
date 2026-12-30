import React from 'react';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import SectionLayout from '../../../../components/shared/SectionLayout';
import ThemeCard from '../../../../components/shared/ThemeCard';
import StoryCaption from '../../../../shared/components/viz/StoryCaption';
import WhichPartsRenderAgainStory from './WhichPartsRenderAgainStory';

const BY_HAND = `const Tips = memo(function Tips({ onReset }) {
  return <button onClick={onReset}>Reset</button>;
});
function Counter() {
  const [count, setCount] = useState(0);
  const handleReset = useCallback(() => setCount(0), []);
  return (
    <div>
      <button onClick={() => setCount(count + 1)}>
        Clicks: {count}
      </button>
      <Tips onReset={handleReset} />
    </div>
  );
}`;

/** How often React called `Tips`, in the first render and 3 clicks: see part 7.4 of the report. */
const CALLS = [
  { code: '`memo` and `useCallback`', without: 1, with: 1 },
  { code: 'The same, with `onReset={() => handleReset()}`', without: 4, with: 1 },
  { code: '`useCallback`, but no `memo`', without: 4, with: 1 },
];

/** What stands in backticks is drawn as code. */
const LIMITS = [
  {
    lead: 'It skips some components.',
    text: 'If the compiler finds code that breaks a Rule of React, or code that it does not support, it leaves that component as it is, and the build goes on. For example, we changed a ref while `Counter` rendered. Then React called `Tips` on every click again.',
  },
  {
    lead: 'You can switch it off.',
    text: 'Put `"use no memo"` on the first line of a component. This is meant for a short time, for example to look for a bug.',
  },
  {
    lead: 'The parent counts.',
    text: 'With `"use no memo"` in `Counter`, React calls `Tips` on every click. With `"use no memo"` in `Tips`, it still does not call `Tips`, because `Counter` returns the same element.',
  },
  {
    lead: 'It cannot see every broken rule.',
    text: 'Such a component is compiled anyway, and may then behave differently. So follow the Rules of React, and test.',
  },
  {
    lead: '`useMemo` and `useCallback` still help',
    text: 'when you need control, for example for a value that an effect depends on. In existing code, leave them in, or test carefully before you remove them.',
  },
];

const TABLE_TITLE = 'calls-of-tips';
const LINK = 'font-semibold text-blue-700 underline';

const Card: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <ThemeCard>
    <h2 className="mb-4 text-2xl font-bold text-gray-900">{title}</h2>
    <div className="space-y-4 leading-relaxed text-gray-700">{children}</div>
  </ThemeCard>
);

const ReactCompiler: React.FC = () => {
  const heroContent = (
    <div className="max-w-4xl mx-auto text-center">
      <h1 className="text-4xl font-bold text-gray-900 mb-4">React Compiler</h1>
      <p className="text-xl text-gray-700">
        <StoryCaption text="A build-time tool that remembers values and elements, so that you write less `memo`, `useMemo` and `useCallback`" />
      </p>
    </div>
  );

  const mainContent = (
    <div className="space-y-6">
      <Card title="What is the React Compiler?">
        <p>
          The React Compiler changes your components and hooks when your app is built. Your source
          code stays the same. The changed code remembers values, functions and elements between
          renders. Each component remembers its own things and shares them with no other component.
        </p>
        <p>It is optional. It has been stable since version 1.0, which came out in October 2025.</p>
        <p>
          It is not the compiler that you may know from JSX. The concept map in the Introduction
          calls Babel a 'JavaScript compiler': that step turns JSX into function calls. The React
          Compiler does a different job in the same build.
        </p>
      </Card>

      <Card title="The same work by hand">
        <p>
          <StoryCaption text="Without the compiler, you can wrap a child in `memo`. React then skips the child if its props are the same as last time. For `Tips` in the story, `memo` alone is enough. If the child gets a function, the function must stay the same too:" />
        </p>
        {/* Focusable, so the keyboard can scroll it */}
        <pre
          tabIndex={0}
          role="group"
          aria-label="Code: memo and useCallback by hand"
          className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900 p-4 text-[12.5px] leading-6 text-slate-300"
        >
          <code>{BY_HAND}</code>
        </pre>
        <p>
          <StoryCaption text="This is easy to get wrong. `onReset={() => handleReset()}` looks the same, but it makes a new function on each render. Then `memo` finds a changed prop, and React calls `Tips` again. And without `memo` on the child, `useCallback` saves no render at all." />
        </p>
        <p id={TABLE_TITLE}>
          <StoryCaption text="How often React called `Tips`, in the first render and 3 clicks together:" />
        </p>
        <div
          tabIndex={0}
          role="group"
          aria-labelledby={TABLE_TITLE}
          className="overflow-x-auto rounded-lg border border-gray-200"
        >
          <table className="w-full text-sm" aria-labelledby={TABLE_TITLE}>
            <thead>
              <tr className="border-b-2 border-gray-200 text-left text-gray-800">
                <th scope="col" className="px-3 py-3 font-semibold sm:px-4">
                  Code
                </th>
                <th scope="col" className="px-3 py-3 font-semibold sm:px-4">
                  Without the compiler
                </th>
                <th scope="col" className="px-3 py-3 font-semibold sm:px-4">
                  With the compiler
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {CALLS.map((row) => (
                <tr key={row.code}>
                  <th scope="row" className="px-3 py-3 text-left font-normal sm:px-4">
                    <StoryCaption text={row.code} />
                  </th>
                  <td className="px-3 py-3 sm:px-4">{row.without}</td>
                  <td className="px-3 py-3 sm:px-4">{row.with}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="What the compiler does not do">
        <ul className="list-disc space-y-3 pl-5">
          {LIMITS.map(({ lead, text }) => (
            <li key={lead}>
              <strong className="text-gray-900">
                <StoryCaption text={lead} />
              </strong>{' '}
              <StoryCaption text={text} />
            </li>
          ))}
        </ul>
      </Card>

      <Card title="How do I notice a skipped component?">
        <p>
          <StoryCaption text="Use the lint rules in `eslint-plugin-react-hooks`, version 7 or later. They report code that breaks a Rule of React, and they work even before you install the compiler. Not every report means that the compiler skipped the component." />
        </p>
        <p>
          <strong className="text-gray-900">Links:</strong> React's{' '}
          <a
            href="https://react.dev/learn/react-compiler/introduction"
            target="_blank"
            rel="noopener noreferrer"
            className={LINK}
          >
            Introduction <ExternalLink size={14} className="inline" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>{' '}
          to the compiler, and the{' '}
          <Link to="/react?section=Hooks" className={LINK}>
            Hooks section
          </Link>
          .
        </p>
      </Card>
    </div>
  );

  return (
    <SectionLayout
      section="react"
      hero={heroContent}
      fullWidth={<WhichPartsRenderAgainStory />}
      mainContent={mainContent}
    />
  );
};

export default ReactCompiler;
