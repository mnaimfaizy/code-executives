import React from 'react';
import { Link } from 'react-router-dom';
import { learningModuleConfigs } from '../shared/constants/moduleNavigation';

const linkClass =
  'font-medium text-indigo-700 underline underline-offset-2 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

const modules = Object.values(learningModuleConfigs);

const About: React.FC = () => (
  <section className="max-w-3xl space-y-8 p-4 sm:p-6">
    <div className="space-y-3">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">About Code Executives</h1>
      <p className="text-gray-700">
        Code Executives shows how the tools you program with work inside. You read the theory, and
        beside it you play a drawing step by step: a call stack that fills, a tree that turns, a
        request that finds its way.
      </p>
    </div>

    <div className="space-y-3">
      <h2 className="text-xl font-semibold text-gray-900">How to use it</h2>
      <ul className="list-disc space-y-2 pl-5 text-gray-700">
        <li>
          <strong>Modules:</strong> pick one below and follow its sections, or open the one you
          need.
        </li>
        <li>
          <strong>Playground:</strong>{' '}
          <a href="/playground" target="_blank" rel="noopener noreferrer" className={linkClass}>
            run your own code
            <span className="sr-only"> (opens in a new tab)</span>
          </a>{' '}
          and watch the stack, the heap and the queues change.
        </li>
        <li>
          <strong>Quizzes:</strong> each one takes a few minutes, and links every wrong answer to
          the section that explains it.
        </li>
        <li>
          <strong>Progress:</strong>{' '}
          <Link to="/progress" className={linkClass}>
            your page
          </Link>{' '}
          lists what you have done. It is kept in this browser, so there is no account.
        </li>
      </ul>
    </div>

    <div className="space-y-3">
      <h2 className="text-xl font-semibold text-gray-900">The {modules.length} modules</h2>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {modules.map(({ id, path, title }) => (
          <li key={id}>
            <Link to={path} className={linkClass}>
              {title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default About;
