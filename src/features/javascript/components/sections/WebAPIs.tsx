import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Code2,
  Globe,
  HardDrive,
  Monitor,
  Network,
  Server,
  Shield,
  Timer,
  Layers,
  ArrowRight,
} from 'lucide-react';
import WhereACallbackWaitsStory from './WhereACallbackWaitsStory';
import TryInPlaygroundLink from '../../../../shared/components/viz/TryInPlaygroundLink';
import { timerApisSample } from '../../utils/sectionSamples';
import SectionPractice from '../../../../shared/components/practice/SectionPractice';

type RuntimeEnvironment = 'browser' | 'node' | 'deno' | 'bun';

// ─── API Lifecycle steps ────────────────────────────────────────────────────
const apiLifecycleSteps = [
  {
    step: '1',
    label: 'JS Call',
    color: 'indigo',
    description: 'JavaScript code calls a Web API (e.g. fetch(), setTimeout()).',
  },
  {
    step: '2',
    label: 'Handed Off',
    color: 'blue',
    description: 'The call is handed to the Runtime environment — not the JS Engine.',
  },
  {
    step: '3',
    label: 'Platform Work',
    color: 'teal',
    description: 'The OS/Browser handles the I/O, timer, or network operation natively.',
  },
  {
    step: '4',
    label: 'Task Queued',
    color: 'amber',
    description:
      'A task is queued. For a timer, it calls the callback. For fetch(), it fulfils the promise, and the .then() callback joins the microtask queue.',
  },
  {
    step: '5',
    label: 'Event Loop',
    color: 'green',
    description: 'The Event Loop takes queued work when the Call Stack is empty.',
  },
];

// ─── API category cards ──────────────────────────────────────────────────────
const apiCategories = [
  {
    id: 'dom',
    label: 'DOM API',
    color: 'blue',
    icon: <Monitor className="w-5 h-5" />,
    envs: ['browser'],
    description:
      'Provides a structured, tree-based representation of HTML/XML documents. Every element, attribute, and text node can be read and manipulated programmatically.',
    examples: ['document.querySelector()', 'element.addEventListener()', 'node.appendChild()'],
    detail:
      'A change applies at once, but the browser draws it later. Reading offsetHeight after a change forces a layout calculation first.',
  },
  {
    id: 'network',
    label: 'Network APIs',
    color: 'green',
    icon: <Network className="w-5 h-5" />,
    envs: ['browser', 'deno', 'node (v18+)'],
    description:
      'Enable asynchronous HTTP communication. fetch() returns a Promise at once. When the response headers arrive, a task fulfils it, and only then do its .then() callbacks join the microtask queue. XMLHttpRequest and WebSocket fire events instead: a task calls their listeners.',
    examples: ['fetch(url)', 'XMLHttpRequest', 'WebSocket'],
    detail:
      'All network callbacks are async — the engine continues executing synchronous code while the request is in-flight.',
  },
  {
    id: 'timing',
    label: 'Timer APIs',
    color: 'amber',
    icon: <Timer className="w-5 h-5" />,
    envs: ['browser', 'node', 'deno', 'bun'],
    description:
      'Schedule code to run after a delay or at a recurring interval. The callback runs in a task of its own (a macrotask), after all pending microtasks drain.',
    examples: ['setTimeout(fn, ms)', 'setInterval(fn, ms)', 'clearTimeout(id)'],
    detail:
      'The delay is a minimum, not a promise. Browsers raise it to at least 4 ms only once timers are nested more than five levels deep.',
  },
  {
    id: 'storage',
    label: 'Storage APIs',
    color: 'purple',
    icon: <HardDrive className="w-5 h-5" />,
    envs: ['browser'],
    description:
      'Persist data on the client side across page loads. localStorage is synchronous and blocks the main thread; IndexedDB is fully asynchronous.',
    examples: ['localStorage.setItem()', 'sessionStorage.getItem()', 'indexedDB.open()'],
    detail:
      'Prefer IndexedDB or the Cache API for large datasets. Synchronous localStorage reads block the event loop.',
  },
  {
    id: 'system',
    label: 'System APIs',
    color: 'emerald',
    icon: <Server className="w-5 h-5" />,
    envs: ['node', 'deno', 'bun'],
    description:
      'Server-side runtimes expose file system, process, and stream APIs. All I/O operations go through libuv (Node) or equivalent async I/O layers.',
    examples: ['fs.readFile()', 'process.env', 'http.createServer()'],
    detail:
      "Non-blocking I/O via libuv thread pool means file reads don't stall the JS event loop.",
  },
  {
    id: 'security',
    label: 'Security & Permissions',
    color: 'red',
    icon: <Shield className="w-5 h-5" />,
    envs: ['browser', 'deno'],
    description:
      'APIs operate within a security sandbox. Browsers enforce same-origin policy and CORS. Deno requires explicit capability flags for each API category.',
    examples: ['CORS headers', 'Content-Security-Policy', 'Deno --allow-net'],
    detail: 'Never expose server-side API keys through browser-accessible Web API calls.',
  },
];

const colorCls: Record<string, { bg: string; border: string; text: string; num: string }> = {
  indigo: {
    bg: 'bg-indigo-50',
    border: 'border-indigo-200',
    text: 'text-indigo-800',
    num: 'bg-indigo-600',
  },
  blue: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-800', num: 'bg-blue-600' },
  teal: { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-800', num: 'bg-teal-600' },
  amber: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-800',
    num: 'bg-amber-500',
  },
  green: {
    bg: 'bg-green-50',
    border: 'border-green-200',
    text: 'text-green-800',
    num: 'bg-green-600',
  },
  purple: {
    bg: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-800',
    num: 'bg-purple-600',
  },
  emerald: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-800',
    num: 'bg-emerald-600',
  },
  red: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-800', num: 'bg-red-600' },
};

// ─── Environments comparison ──────────────────────────────────────────────────
const environments = [
  {
    id: 'browser' as RuntimeEnvironment,
    label: 'Browser',
    color: '#3b82f6',
    colorCls: 'blue',
    icon: <Globe className="w-5 h-5" />,
    tagline: 'User-facing UI & web interactions',
    apis: ['DOM API', 'Fetch API', 'Timer APIs', 'LocalStorage', 'WebGL / Canvas', 'WebSockets'],
    missing: ['File System', 'HTTP Server', 'Process APIs'],
  },
  {
    id: 'node' as RuntimeEnvironment,
    label: 'Node.js',
    color: '#22c55e',
    colorCls: 'green',
    icon: <Server className="w-5 h-5" />,
    tagline: 'Server-side JavaScript with libuv I/O',
    apis: ['File System', 'HTTP/HTTPS', 'Process APIs', 'Streams', 'Timer APIs', 'Crypto'],
    missing: ['DOM API', 'LocalStorage', 'WebGL'],
  },
  {
    id: 'deno' as RuntimeEnvironment,
    label: 'Deno',
    color: '#8b5cf6',
    colorCls: 'purple',
    icon: <Shield className="w-5 h-5" />,
    tagline: 'Secure-by-default with permission flags',
    apis: [
      'Fetch API (built-in)',
      'Deno.readTextFile()',
      'Timer APIs',
      'WebSockets',
      'Streams API',
    ],
    missing: ['DOM API', 'require() / CommonJS'],
  },
  {
    id: 'bun' as RuntimeEnvironment,
    label: 'Bun',
    color: '#f59e0b',
    colorCls: 'amber',
    icon: <Layers className="w-5 h-5" />,
    tagline: 'Fast all-in-one JS runtime & bundler',
    apis: ['Bun.file()', 'Fetch API', 'Timer APIs', 'SQLite (built-in)', 'HTTP Server'],
    missing: ['DOM API', 'Deno-style permissions'],
  },
];

// ─── Code scenarios ───────────────────────────────────────────────────────────
const scenarios = [
  {
    id: 'fetch',
    title: 'Fetch API',
    description: 'fetch() is async and non-blocking — it hands the request to the Runtime.',
    env: 'Browser / Deno / Node 18+',
    code: `// Fetch is handed to the browser's network layer.
// JS engine continues executing while request is in-flight.

console.log('1 – before fetch');

fetch('https://api.example.com/users')
  .then(res => res.json())          // microtask, after a task fulfils the promise
  .then(data => {
    console.log('3 – data:', data); // microtask, once the body is read
  });

console.log('2 – after fetch (sync continues!)');

// Console output:
// 1 – before fetch
// 2 – after fetch (sync continues!)
// 3 – data: [...]  ← arrives later via microtask`,
    output: ['1 – before fetch', '2 – after fetch (sync continues!)', '3 – data: [...]'],
    note: 'fetch() immediately returns a Promise. The network I/O happens off the JS thread. When the response headers arrive, the browser queues a task that fulfils the promise, and only then does the first .then() callback join the microtask queue. res.json() returns another promise, so the second callback waits for the body.',
  },
  {
    id: 'timer',
    title: 'Timer APIs',
    description: 'setTimeout callbacks are macrotasks — they run after all microtasks drain.',
    env: 'All Runtimes',
    code: timerApisSample.code,
    playground: timerApisSample,
    output: ['sync: start', 'sync: end', 'micro: promise', 'macro: timeout'],
    note: 'Even with a 0 ms delay, setTimeout is a macrotask and will always run after all pending microtasks (Promises) are drained.',
  },
  {
    id: 'dom',
    title: 'DOM API',
    description: 'DOM manipulation is synchronous — changes reflect immediately in the JS context.',
    env: 'Browser only',
    code: `// DOM reads/writes are synchronous in JavaScript,
// but rendering (painting) is batched by the browser.

const el = document.getElementById('app');
el.textContent = 'Hello, World!'; // synchronous

// Reading layout properties forces synchronous reflow
const height = el.offsetHeight;   // forces layout recalc

// Multiple writes before read = browser batches them
el.style.color = 'red';           // write
el.style.fontSize = '24px';       // write
// Both writes are painted in a single browser frame

console.log('DOM update complete');`,
    output: ['DOM update complete'],
    note: 'Writing to the DOM is synchronous in JS, but the browser batches visual repaints. Reading layout properties (offsetHeight, getBoundingClientRect) forces a synchronous layout recalculation — avoid alternating reads and writes in loops.',
  },
  {
    id: 'fs',
    title: 'File System (Node.js)',
    description: 'File I/O is handled by libuv — non-blocking in the async form.',
    env: 'Node.js / Deno / Bun',
    code: `const fs = require('fs');

console.log('1 – before readFile');

// Async version: the callback runs later, in the poll phase
fs.readFile('package.json', 'utf8', (err, data) => {
  if (err) throw err;
  console.log('3 – file contents received');
  console.log('   size:', data.length, 'chars');
});

console.log('2 – after readFile (non-blocking)');

// Console output:
// 1 – before readFile
// 2 – after readFile (non-blocking)
// 3 – file contents received  ← I/O callback via event loop`,
    output: [
      '1 – before readFile',
      '2 – after readFile (non-blocking)',
      '3 – file contents received',
    ],
    note: "fs.readFile() uses libuv's thread pool for I/O — the JS event loop is never blocked. The callback runs in the poll phase, once a pool thread has finished the read.",
  },
];

// ─── Gotchas ──────────────────────────────────────────────────────────────────
const gotchas = [
  {
    title: 'CORS blocks cross-origin Fetch',
    severity: 'high',
    description:
      "By default, browsers block fetch() responses from different origins unless the server sends the correct Access-Control-Allow-Origin header. This is a browser security policy — it doesn't apply in Node.js.",
    fix: 'Configure CORS headers on your server, or use a proxy for development. Never disable CORS entirely in production.',
  },
  {
    title: 'API availability varies by runtime',
    severity: 'medium',
    description:
      "Code using document, window, or localStorage will throw ReferenceError in Node.js. Conversely, require() and process.env don't exist in browsers. Always guard environment-specific API calls.",
    fix: "Check typeof window !== 'undefined' for browser APIs, or use runtime detection libraries. Better yet, design isomorphic code that uses only universal APIs.",
  },
  {
    title: 'Synchronous localStorage blocks the thread',
    severity: 'medium',
    description:
      'localStorage.getItem() is synchronous and runs on the main thread. Large reads or frequent writes cause measurable jank. The API was designed for small key-value pairs.',
    fix: 'Use IndexedDB (via idb wrapper) or the Origin Private File System for large data. Defer expensive storage operations with requestIdleCallback.',
  },
  {
    title: "setTimeout(fn, 0) isn't immediate",
    severity: 'low',
    description:
      'A 0 ms setTimeout still queues a task (a macrotask), so its callback runs after all pending microtasks. The browser may redraw the page before it, but does not have to. Browsers raise the delay to at least 4 ms only once timers are nested more than five levels deep.',
    fix: 'Use queueMicrotask(fn) or Promise.resolve().then(fn) when you need truly near-immediate async scheduling.',
  },
];

const WebAPIs: React.FC = () => {
  const [activeScenario, setActiveScenario] = useState(0);
  return (
    <section className="mb-8">
      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <div className="bg-linear-to-br from-emerald-50 via-teal-50 to-cyan-50 rounded-2xl p-8 mb-8 border border-emerald-200 shadow-lg">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Web APIs &amp; Runtime Integration
          </h1>
          <p className="text-xl text-gray-700 mb-6 leading-relaxed">
            Web APIs are the bridge between JavaScript code and the underlying platform. Provided by
            the <strong>Runtime environment</strong> — not the engine — they give JS access to the
            DOM, network, file system, timers, and more through standardized async interfaces.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {[
              {
                label: 'DOM API',
                cls: 'bg-blue-100 text-blue-800',
                icon: <Monitor className="w-4 h-4" />,
              },
              {
                label: 'Fetch API',
                cls: 'bg-green-100 text-green-800',
                icon: <Network className="w-4 h-4" />,
              },
              {
                label: 'Timer APIs',
                cls: 'bg-amber-100 text-amber-800',
                icon: <Timer className="w-4 h-4" />,
              },
              {
                label: 'File System',
                cls: 'bg-emerald-100 text-emerald-800',
                icon: <HardDrive className="w-4 h-4" />,
              },
              {
                label: 'Storage APIs',
                cls: 'bg-purple-100 text-purple-800',
                icon: <HardDrive className="w-4 h-4" />,
              },
              {
                label: 'Security Sandbox',
                cls: 'bg-red-100 text-red-800',
                icon: <Shield className="w-4 h-4" />,
              },
            ].map(({ label, cls, icon }) => (
              <span
                key={label}
                className={`inline-flex items-center gap-2 ${cls} px-4 py-2 rounded-full text-sm font-semibold`}
              >
                {icon} {label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── How Web APIs work ─────────────────────────────────────────────── */}
      <div className="bg-white rounded-xl p-8 mb-8 shadow-lg border border-gray-200">
        <h2 className="text-3xl font-bold text-gray-900 mb-6">How Web APIs Work</h2>
        <div className="grid md:grid-cols-2 gap-8 mb-8">
          <div>
            <h3 className="text-xl font-semibold text-gray-800 mb-4">Outside the Engine</h3>
            <p className="text-gray-700 mb-4 leading-relaxed">
              The JavaScript Engine (V8, SpiderMonkey) only understands pure JavaScript — it has no
              concept of the DOM, HTTP, or the file system. Web APIs are provided by the{' '}
              <strong>host environment</strong> (browser, Node.js, Deno) through bindings exposed to
              JS code.
            </p>
            <p className="text-gray-700 leading-relaxed">
              When JavaScript calls <code className="bg-gray-100 px-1 rounded">fetch()</code> or{' '}
              <code className="bg-gray-100 px-1 rounded">setTimeout()</code>, the work is
              <strong> delegated to the runtime</strong>, which uses native OS threads or browser
              internals. The JS thread remains free to continue executing synchronous code.
            </p>
          </div>
          <div>
            <h3 className="text-xl font-semibold text-gray-800 mb-4">Runtime Architecture</h3>
            <div className="bg-linear-to-r from-emerald-50 to-teal-50 rounded-xl p-5 border border-emerald-200">
              {/* Architecture mini-diagram: side by side, the three boxes are wider than a phone. */}
              <div className="flex flex-col sm:flex-row items-stretch gap-2 text-xs">
                <div className="flex-1 bg-indigo-100 border border-indigo-300 rounded-lg p-3 text-center">
                  <div className="font-bold text-indigo-800 mb-1">JS Engine</div>
                  <div className="text-indigo-700">V8 / SpiderMonkey</div>
                  <div className="text-indigo-600 mt-1">Call Stack + Heap</div>
                </div>
                <div className="flex items-center justify-center text-gray-400">
                  <ArrowRight className="w-4 h-4 rotate-90 sm:rotate-0" />
                </div>
                <div className="flex-1 bg-emerald-100 border border-emerald-300 rounded-lg p-3 text-center">
                  <div className="font-bold text-emerald-800 mb-1">Web APIs</div>
                  <div className="text-emerald-700">Runtime layer</div>
                  <div className="text-emerald-600 mt-1">DOM · Fetch · Timers</div>
                </div>
                <div className="flex items-center justify-center text-gray-400">
                  <ArrowRight className="w-4 h-4 rotate-90 sm:rotate-0" />
                </div>
                <div className="flex-1 bg-amber-100 border border-amber-300 rounded-lg p-3 text-center">
                  <div className="font-bold text-amber-800 mb-1">Event Loop</div>
                  <div className="text-amber-700">Callback queue</div>
                  <div className="text-amber-600 mt-1">Task scheduling</div>
                </div>
              </div>
              <div className="mt-3 text-xs text-gray-600 text-center">
                JS Engine + Web APIs + Event Loop = Complete Runtime Environment
              </div>
            </div>
          </div>
        </div>

        {/* API Lifecycle */}
        <div className="bg-linear-to-r from-emerald-50 to-teal-50 rounded-lg p-6">
          <h3 className="text-xl font-semibold text-gray-800 mb-5">API Call Lifecycle</h3>
          <div className="flex flex-wrap gap-3">
            {apiLifecycleSteps.map(({ step, label, color, description }) => {
              const c = colorCls[color];
              return (
                <div
                  key={step}
                  className={`flex-1 min-w-36 ${c.bg} ${c.border} border rounded-xl p-4`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className={`w-7 h-7 ${c.num} text-white rounded-full flex items-center justify-center text-xs font-bold shrink-0`}
                    >
                      {step}
                    </span>
                    <span className={`font-semibold ${c.text} text-sm`}>{label}</span>
                  </div>
                  <p className="text-xs text-gray-600">{description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Story: where a callback is before it reaches a queue ─────────────── */}
      <div className="mb-8">
        <WhereACallbackWaitsStory />
      </div>

      {/* ── API Categories ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-xl p-8 mb-8 shadow-lg border border-gray-200">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">API Categories in Depth</h2>
        <p className="text-gray-600 mb-6">
          Web APIs are grouped by purpose. Availability varies significantly across browser,
          Node.js, Deno, and Bun runtimes.
        </p>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {apiCategories.map((cat) => {
            const c = colorCls[cat.color];
            return (
              <div
                key={cat.id}
                className={`${c.bg} ${c.border} border rounded-xl p-5 hover:shadow-md transition-shadow`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <span
                    className={`w-9 h-9 ${c.num} text-white rounded-lg flex items-center justify-center shrink-0`}
                  >
                    {cat.icon}
                  </span>
                  <div>
                    <h3 className={`font-semibold ${c.text} text-base`}>{cat.label}</h3>
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {cat.envs.map((e) => (
                        <span
                          key={e}
                          className="text-xs bg-white border border-gray-200 rounded px-1.5 py-0.5 text-gray-600"
                        >
                          {e}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <p className="text-sm text-gray-700 mb-3">{cat.description}</p>
                <div className="bg-white rounded-lg p-3 border border-gray-200 mb-2">
                  <div className={`text-xs font-semibold ${c.text} mb-1.5`}>Common methods:</div>
                  <ul className="space-y-0.5">
                    {cat.examples.map((ex) => (
                      <li key={ex}>
                        <code className={`text-xs ${c.bg} px-1.5 py-0.5 rounded font-mono`}>
                          {ex}
                        </code>
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="text-xs text-gray-500 italic">{cat.detail}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Environment Comparison ─────────────────────────────────────────── */}
      <div className="bg-white rounded-xl p-8 mb-8 shadow-lg border border-gray-200">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Runtime Environments Compared</h2>
        <p className="text-gray-600 mb-6">
          Each JavaScript runtime exposes a different set of Web APIs. Code that works in the
          browser may not work in Node.js, and vice versa.
        </p>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {environments.map((env) => {
            const c = colorCls[env.colorCls];
            return (
              <div
                key={env.id}
                className={`${c.bg} ${c.border} border rounded-xl p-5 hover:shadow-md transition-shadow`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <span
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-white"
                    style={{ backgroundColor: env.color }}
                  >
                    {env.icon}
                  </span>
                  <div>
                    <h3 className={`font-bold ${c.text} text-base`}>{env.label}</h3>
                    <p className="text-xs text-gray-500">{env.tagline}</p>
                  </div>
                </div>
                <div className="mb-3">
                  <div className="text-xs font-semibold text-gray-700 mb-1.5">Available APIs:</div>
                  <ul className="space-y-1">
                    {env.apis.map((api) => (
                      <li key={api} className="flex items-center gap-1.5 text-xs text-gray-700">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: env.color }}
                        />
                        {api}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-xs font-semibold text-gray-500 mb-1">Not available:</div>
                  <ul className="space-y-0.5">
                    {env.missing.map((m) => (
                      <li key={m} className="flex items-center gap-1.5 text-xs text-gray-400">
                        <span className="w-1.5 h-1.5 bg-gray-300 rounded-full shrink-0" />
                        {m}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Code scenarios ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-xl p-8 mb-8 shadow-lg border border-gray-200">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">
          <Code2 className="inline w-7 h-7 mr-2 text-emerald-600" />
          API Usage Scenarios
        </h2>
        <p className="text-gray-600 mb-6">
          Select a scenario to understand how each Web API integrates with the event loop and what
          the execution order looks like.
        </p>
        <div className="flex flex-wrap gap-2 mb-6">
          {scenarios.map((s, i) => (
            <button
              key={s.id}
              onClick={() => setActiveScenario(i)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                activeScenario === i
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
              }`}
            >
              {s.title}
            </button>
          ))}
        </div>
        {/* One named column on a phone: without it, the longest line of code sets the page's width. */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold text-gray-800 text-sm">
                {scenarios[activeScenario].title}
              </span>
              <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full ml-auto">
                {scenarios[activeScenario].env}
              </span>
            </div>
            <p className="text-sm text-gray-600 mb-3">{scenarios[activeScenario].description}</p>
            <pre className="bg-gray-900 text-green-400 rounded-xl p-5 text-xs overflow-x-auto leading-relaxed font-mono">
              {scenarios[activeScenario].code}
            </pre>
            {scenarios[activeScenario].playground && (
              <div className="mt-3">
                <TryInPlaygroundLink
                  example={scenarios[activeScenario].playground.example}
                  lens={scenarios[activeScenario].playground.lens}
                >
                  {scenarios[activeScenario].playground.tryIt}
                </TryInPlaygroundLink>
              </div>
            )}
          </div>
          <div>
            <div className="font-semibold text-gray-800 text-sm mb-3">
              Console Output (in order)
            </div>
            <div className="space-y-2 mb-4">
              {scenarios[activeScenario].output.map((line, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-lg px-4 py-2"
                >
                  <span className="w-5 h-5 bg-emerald-600 text-white rounded-full text-xs flex items-center justify-center font-bold shrink-0">
                    {i + 1}
                  </span>
                  <code className="text-sm text-gray-800 font-mono">{line}</code>
                </div>
              ))}
            </div>
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
              <strong>Key insight:</strong> {scenarios[activeScenario].note}
            </div>
          </div>
        </div>
      </div>

      {/* ── Common Gotchas ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-xl p-8 mb-8 shadow-lg border border-gray-200">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">
          <AlertTriangle className="inline w-7 h-7 mr-2 text-amber-500" />
          Common Gotchas
        </h2>
        <p className="text-gray-600 mb-6">
          These are the Web API pitfalls that catch developers off-guard when moving between
          runtimes or writing async code.
        </p>
        <div className="grid md:grid-cols-2 gap-6">
          {gotchas.map((g) => (
            <div
              key={g.title}
              className={`border rounded-xl p-5 ${
                g.severity === 'high'
                  ? 'border-red-200 bg-red-50'
                  : g.severity === 'medium'
                    ? 'border-amber-200 bg-amber-50'
                    : 'border-yellow-200 bg-yellow-50'
              }`}
            >
              <div className="flex items-start gap-3 mb-2">
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    g.severity === 'high'
                      ? 'text-red-500'
                      : g.severity === 'medium'
                        ? 'text-amber-500'
                        : 'text-yellow-500'
                  }`}
                />
                <div>
                  <h3 className="font-semibold text-gray-900 text-sm">{g.title}</h3>
                  <span
                    className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                      g.severity === 'high'
                        ? 'bg-red-200 text-red-800'
                        : g.severity === 'medium'
                          ? 'bg-amber-200 text-amber-800'
                          : 'bg-yellow-200 text-yellow-800'
                    }`}
                  >
                    {g.severity} severity
                  </span>
                </div>
              </div>
              <p className="text-sm text-gray-700 mb-3">{g.description}</p>
              <div className="bg-white rounded-lg p-3 border border-gray-200">
                <span className="text-xs font-semibold text-green-700">Fix: </span>
                <span className="text-xs text-gray-700">{g.fix}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <SectionPractice moduleId="javascript" section="Web APIs & Platform" />
    </section>
  );
};

export default WebAPIs;
