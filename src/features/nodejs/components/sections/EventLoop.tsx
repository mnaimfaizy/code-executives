import React from 'react';
import SectionLayout from '../../../../components/shared/SectionLayout';
import ThemeCard from '../../../../components/shared/ThemeCard';
import CTASection from '../../../../components/shared/CTASection';
import EventLoopViz from '../visualizations/2d/EventLoopViz';
import { Lightbulb } from 'lucide-react';

/** Written out whole: Tailwind cannot see built class names. */
const PHASE_CLASSES = {
  indigo: { card: 'from-indigo-50 border-indigo-200', title: 'text-indigo-800' },
  cyan: { card: 'from-cyan-50 border-cyan-200', title: 'text-cyan-800' },
  emerald: { card: 'from-emerald-50 border-emerald-200', title: 'text-emerald-800' },
  amber: { card: 'from-amber-50 border-amber-200', title: 'text-amber-800' },
  pink: { card: 'from-pink-50 border-pink-200', title: 'text-pink-800' },
  red: { card: 'from-red-50 border-red-200', title: 'text-red-800' },
} as const;

interface Phase {
  phase: string;
  desc: string;
  detail: string;
  color: keyof typeof PHASE_CLASSES;
}

const EventLoop: React.FC = () => {
  const navigateToSection = (sectionName: string): void => {
    window.location.href = '/nodejs?section=' + encodeURIComponent(sectionName);
  };

  const heroContent = (
    <div className="max-w-4xl mx-auto text-center">
      <h1 className="text-4xl font-bold text-gray-900 mb-4">🔄 The Node.js Event Loop</h1>
      <p className="text-xl text-gray-700 leading-relaxed">
        The event loop is the beating heart of Node.js. It&apos;s a continuous cycle that processes
        callbacks, I/O events, and timers — all on a single thread. Understanding it is the key to
        writing performant, non-blocking code.
      </p>
    </div>
  );

  const mainContent = (
    <>
      {/* Where slow work happens */}
      <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-2xl p-6 border border-amber-200 mb-8">
        <div className="flex items-start gap-4">
          <div className="bg-amber-100 p-2 rounded-full flex-shrink-0">
            <Lightbulb className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-amber-900 mb-2">
              What the loop does while work is running
            </h3>
            <p className="text-gray-700 leading-relaxed mb-3">
              Node runs your JavaScript on one thread. Slow work happens somewhere else. A thread
              pool reads files and computes password hashes. The operating system watches the
              network connections. In the meantime, the loop runs other callbacks that are ready.
            </p>
            <p className="text-gray-700 leading-relaxed">
              When nothing is ready, the loop sleeps in the poll phase. It wakes up when a result
              arrives or a timer is due. But if your own code is slow, the loop can&apos;t run
              anything else until that code ends.
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Visualization */}
      <ThemeCard>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">
          Interactive Event Loop Visualization
        </h2>
        <p className="text-gray-700 mb-6 leading-relaxed">
          A simplified animation with 5 of the 6 phases. It doesn&apos;t run a real program, and its
          order isn&apos;t exact.
        </p>
        <EventLoopViz />
      </ThemeCard>

      {/* 6 Phases Explained */}
      <ThemeCard>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">The 6 Phases of the Event Loop</h2>
        <p className="text-gray-700 mb-6 leading-relaxed">
          Before the first round, Node runs the timers that are already due, once. Then every round
          goes through the phases in this order.
        </p>
        <div className="space-y-4">
          {(
            [
              {
                phase: '1. Pending Callbacks',
                desc: 'Executes I/O callbacks deferred to the next loop iteration (e.g., TCP errors).',
                detail:
                  'Some system operations like ECONNREFUSED report errors asynchronously. These get queued here.',
                color: 'cyan',
              },
              {
                phase: '2. Idle / Prepare',
                desc: 'Internal housekeeping phase used by Node.js internals only.',
                detail:
                  'This phase is used internally by libuv. You never interact with it directly.',
                color: 'emerald',
              },
              {
                phase: '3. Poll',
                desc: 'Retrieves new I/O events. Executes I/O-related callbacks (almost everything except timers, close, and setImmediate).',
                detail:
                  'This is where Node spends most of its time. It calculates how long to block and poll for I/O, then processes events in the poll queue.',
                color: 'amber',
              },
              {
                phase: '4. Check',
                desc: 'setImmediate() callbacks are executed here, right after the poll phase.',
                detail:
                  "In a callback of the poll phase, setImmediate() always runs before a timer that you set there. Check comes before timers in the same round. In the main script, the order of the two isn't guaranteed.",
                color: 'pink',
              },
              {
                phase: '5. Close Callbacks',
                desc: 'Close callbacks of handles such as sockets, e.g. after socket.destroy().',
                detail:
                  'Not every close event comes from this phase. The close event of a file stream, for example, comes through process.nextTick().',
                color: 'red',
              },
              {
                phase: '6. Timers',
                desc: 'Executes callbacks from setTimeout() and setInterval() whose thresholds have elapsed.',
                detail:
                  'A timer specifies the minimum delay, not the exact time. If the event loop is busy with other callbacks, the timer fires later.',
                color: 'indigo',
              },
            ] satisfies Phase[]
          ).map((item) => (
            <div
              key={item.phase}
              className={`bg-gradient-to-r to-white rounded-xl p-5 border ${PHASE_CLASSES[item.color].card}`}
            >
              <h3 className={`text-lg font-semibold mb-2 ${PHASE_CLASSES[item.color].title}`}>
                {item.phase}
              </h3>
              <p className="text-gray-700 mb-2">{item.desc}</p>
              <p className="text-sm text-gray-600 italic">{item.detail}</p>
            </div>
          ))}
        </div>
      </ThemeCard>

      {/* Microtasks & process.nextTick */}
      <ThemeCard>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">⚡ Microtasks: The VIP Queue</h2>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-gradient-to-r from-violet-50 to-purple-50 rounded-xl p-5 border border-violet-200">
            <h3 className="text-lg font-semibold text-violet-800 mb-3">process.nextTick()</h3>
            <p className="text-gray-700 mb-3 text-sm leading-relaxed">
              Runs as soon as the current callback ends, before the event loop continues. In
              CommonJS code and inside callbacks, it runs before promise callbacks. At the top level
              of an ES module, promise callbacks run first.
            </p>
            <div className="bg-white rounded-lg p-3 border border-violet-100">
              <pre className="text-xs text-gray-700 font-mono whitespace-pre-wrap">{`process.nextTick(() => {
  console.log('I run FIRST!');
});

Promise.resolve().then(() => {
  console.log('I run second');
});

setTimeout(() => {
  console.log('I run last');
}, 0);`}</pre>
            </div>
          </div>
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-5 border border-blue-200">
            <h3 className="text-lg font-semibold text-blue-800 mb-3">Promise Microtasks</h3>
            <p className="text-gray-700 mb-3 text-sm leading-relaxed">
              Promise .then() and .catch() callbacks run in the microtask queue. Node empties this
              queue after every callback, not only between two phases. Inside a callback, it comes
              after the nextTick queue.
            </p>
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <p className="text-sm font-semibold text-gray-800 mb-2">
                Order in a CommonJS script or inside a callback:
              </p>
              <ol className="text-sm text-gray-700 space-y-1">
                <li>1️⃣ Synchronous code (call stack)</li>
                <li>2️⃣ process.nextTick() queue</li>
                <li>3️⃣ Promise microtask queue</li>
                <li>4️⃣ Event loop phase callbacks</li>
              </ol>
            </div>
          </div>
        </div>
      </ThemeCard>

      {/* libuv thread pool */}
      <ThemeCard>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">
          🔧 libuv: The C Library Behind the Loop
        </h2>
        <p className="text-gray-700 mb-4 leading-relaxed">
          Node.js delegates I/O operations to <strong>libuv</strong>, a C library that provides the
          event loop, async I/O, and a thread pool. By default, libuv creates a thread pool of{' '}
          <strong>4 threads</strong> (configurable via UV_THREADPOOL_SIZE up to 1024). Timers use
          neither the pool nor the operating system&apos;s I/O. libuv keeps them in its own list and
          checks them itself.
        </p>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-gray-50 rounded-xl p-5 border border-gray-200">
            <h4 className="font-semibold text-gray-800 mb-3">Operations Using Thread Pool:</h4>
            <ul className="text-sm text-gray-700 space-y-2">
              <li>📁 File system operations (fs.readFile)</li>
              <li>🔐 Crypto operations (crypto.pbkdf2)</li>
              <li>🗜️ Compression (zlib.deflate)</li>
              <li>🔍 DNS lookups (dns.lookup)</li>
            </ul>
          </div>
          <div className="bg-gray-50 rounded-xl p-5 border border-gray-200">
            <h4 className="font-semibold text-gray-800 mb-3">Operations Using OS Kernel:</h4>
            <ul className="text-sm text-gray-700 space-y-2">
              <li>🌐 Network I/O (TCP, UDP, HTTP)</li>
              <li>🔌 Pipes and Unix domain sockets</li>
              <li>📡 DNS resolution (dns.resolve)</li>
            </ul>
          </div>
        </div>
      </ThemeCard>
    </>
  );

  return (
    <>
      <SectionLayout section="nodejs" hero={heroContent} mainContent={mainContent} />
      <CTASection
        title="Next: Async Programming Patterns"
        description="Learn how callbacks, Promises, and async/await evolved to tame the event loop."
        buttonText="Continue to Async Programming →"
        onButtonClick={() => navigateToSection('Async Programming')}
        colorScheme="green"
      />
    </>
  );
};

export default EventLoop;
