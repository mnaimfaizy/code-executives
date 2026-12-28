import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import SectionLayout from '../../../../components/shared/SectionLayout';
import ThemeCard from '../../../../components/shared/ThemeCard';
import StatsGrid from '../../../../components/shared/StatsGrid';
import WhichTwoToFreeStory from './WhichTwoToFreeStory';
import PythonCodeBlock from '../shared/PythonCodeBlock';

const codeExamples: Record<string, { code: string; title: string; output?: string }> = {
  refcount: {
    title: 'Reference Counting with sys.getrefcount()',
    code: `import sys

a = [1, 2, 3]
print(sys.getrefcount(a))  # 2: a and the argument (in a function, 3.14 shows 1)

b = a                       # another reference
print(sys.getrefcount(a))  # 3

c = a
print(sys.getrefcount(a))  # 4

del b                       # remove one reference
print(sys.getrefcount(a))  # 3

del c
print(sys.getrefcount(a))  # 2 (back to a + arg)`,
    output: `2\n3\n4\n3\n2`,
  },
  gc_module: {
    title: 'Controlling the Garbage Collector (example output from Python 3.13)',
    code: `import gc

# Check current thresholds
print(gc.get_threshold())  # depends on the version

# Get GC statistics per generation
for i, stats in enumerate(gc.get_stats()):
    print(f"Gen {i}: {stats['collections']} collections, "
          f"{stats['collected']} collected")

# Manually trigger collection
collected = gc.collect()
print(f"Collected {collected} objects")

# Disable GC for performance-critical code
gc.disable()
# ... performance-critical section ...
gc.enable()

# See what the collector finds: SAVEALL keeps it instead of freeing it
gc.set_debug(gc.DEBUG_SAVEALL)
gc.collect()
print(f"Unreachable: {gc.garbage}")
gc.set_debug(0)       # turn it off again
gc.garbage.clear()    # let go of the kept objects`,
    output: `(2000, 10, 10)\nGen 0: 3 collections, 24 collected\nGen 1: 0 collections, 0 collected\nGen 2: 0 collections, 0 collected\nCollected 0 objects\nUnreachable: []`,
  },
  weakref: {
    title: 'Weak References — Avoiding Memory Leaks',
    code: `import weakref

class ExpensiveObject:
    def __init__(self, name):
        self.name = name
    def __repr__(self):
        return f"ExpensiveObject({self.name!r})"
    def __del__(self):
        print(f"{self.name} is being destroyed")

# Strong reference keeps object alive
obj = ExpensiveObject("data")
strong_ref = obj

# Weak reference does NOT increase ref count
weak_ref = weakref.ref(obj)
print(weak_ref())  # ExpensiveObject('data')

del obj             # still alive (strong_ref exists)
print(weak_ref())  # ExpensiveObject('data')

del strong_ref      # NOW destroyed (ref count = 0)
print(weak_ref())  # None (object was collected)

# WeakValueDictionary for caches
cache = weakref.WeakValueDictionary()
obj2 = ExpensiveObject("cached")
cache["key"] = obj2
print("key" in cache)  # True
del obj2
print("key" in cache)  # False (auto-removed)`,
    output: `ExpensiveObject('data')\nExpensiveObject('data')\ndata is being destroyed\nNone\nTrue\ncached is being destroyed\nFalse`,
  },
  tracemalloc: {
    title: 'Memory Profiling with tracemalloc',
    code: `import tracemalloc

# Start tracing memory allocations
tracemalloc.start()

# Your code that uses memory
data = [i ** 2 for i in range(10000)]
big_dict = {str(i): i for i in range(5000)}
nested = [[j for j in range(100)] for _ in range(100)]

# Take a snapshot
snapshot = tracemalloc.take_snapshot()

# Display top 5 memory consumers
print("Top 5 memory allocations:")
for stat in snapshot.statistics("lineno")[:5]:
    print(f"  {stat}")

# Compare two snapshots to find leaks
snapshot1 = tracemalloc.take_snapshot()
more_data = [0] * 1000000  # allocate more
snapshot2 = tracemalloc.take_snapshot()

diff = snapshot2.compare_to(snapshot1, "lineno")
print("\\nMemory changes:")
for stat in diff[:3]:
    print(f"  {stat}")

# Current and peak memory usage
current, peak = tracemalloc.get_traced_memory()
print(f"\\nCurrent: {current / 1024:.1f} KB")
print(f"Peak:    {peak / 1024:.1f} KB")

tracemalloc.stop()`,
    output: `Top 5 memory allocations:\n  <script>:5: size=352 KiB, count=10001\n  <script>:6: size=234 KiB, count=5001\n  <script>:7: size=89 KiB, count=101\n\nMemory changes:\n  <script>:14: size=7813 KiB, count=1\n\nCurrent: 8512.3 KB\nPeak:    8520.1 KB`,
  },
};

const MemoryManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('refcount');

  const tabs = [
    { key: 'refcount', label: 'sys.getrefcount()' },
    { key: 'gc_module', label: 'gc Module' },
    { key: 'weakref', label: 'weakref' },
    { key: 'tracemalloc', label: 'tracemalloc' },
  ];

  const heroContent = (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Python Memory Management</h1>
        <p className="text-xl text-gray-700 leading-relaxed">
          How Python handles memory allocation, garbage collection, and object lifecycle
        </p>
      </div>
      <StatsGrid
        stats={[
          { value: 'Reference', label: 'Counting (Primary)' },
          { value: 'Generational', label: 'Cyclic GC' },
          { value: 'pymalloc', label: 'Arena → Pool → Block' },
        ]}
        colorScheme="blue"
      />
    </div>
  );

  const story = (
    <>
      <WhichTwoToFreeStory />
      <div className="mt-6 space-y-4 leading-relaxed text-gray-800">
        <p className="rounded-xl border border-blue-200 bg-blue-50 p-5 text-lg font-semibold text-blue-900">
          Python frees an object at once when its count reaches 0. Objects that only link to each
          other never get there. For them, the collector subtracts the links between objects and
          keeps everything that can still be reached from outside. It frees the rest.
        </p>
        <p>
          Here, <code>gc.collect()</code> starts the collector. It also runs by itself, at moments
          that depend on the Python version. The story shows CPython&apos;s default build.
        </p>
        <p>
          JavaScript&apos;s collector works the other way round. It starts from the roots, for
          example the running functions, and marks what it can reach. Python frees most objects by
          their count and needs the collector only for cycles. In both languages, an unused cycle is
          freed.{' '}
          <Link
            to="/javascript?section=Garbage%20Collection"
            className="font-semibold text-blue-700 underline"
          >
            See the JavaScript Garbage Collection story
          </Link>
        </p>
      </div>
    </>
  );

  const mainContent = (
    <>
      {/* Code Examples */}
      <ThemeCard>
        <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <span className="text-indigo-500">💻</span>
          Memory Management in Practice
        </h3>
        <div className="flex flex-wrap gap-2 mb-4">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <PythonCodeBlock
          code={codeExamples[activeTab].code}
          title={codeExamples[activeTab].title}
          output={codeExamples[activeTab].output}
          showLineNumbers
        />
      </ThemeCard>

      {/* Memory Management Internals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ThemeCard>
          <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <span className="text-blue-500">🔢</span>
            Reference Counting
          </h3>
          <div className="space-y-3 text-sm text-gray-700">
            <div className="bg-blue-50 p-3 rounded-lg border-l-4 border-blue-400">
              <h4 className="font-semibold text-blue-900 mb-1">How It Works</h4>
              <p>
                Every PyObject has a <code className="bg-blue-100 px-1 rounded">ob_refcnt</code>{' '}
                field. It goes up with every new reference: a name, an attribute, a list item, an
                argument. It goes down when a reference goes away: with{' '}
                <code className="bg-blue-100 px-1 rounded">del</code>, when a name or attribute gets
                another value, or when a function ends.
              </p>
            </div>
            <div className="bg-blue-50 p-3 rounded-lg border-l-4 border-blue-400">
              <h4 className="font-semibold text-blue-900 mb-1">Immediate Cleanup</h4>
              <p>
                When <code className="bg-blue-100 px-1 rounded">ob_refcnt</code> reaches 0,{' '}
                <code className="bg-blue-100 px-1 rounded">tp_dealloc</code> is called immediately —
                no waiting for GC.
              </p>
            </div>
            <div className="bg-blue-50 p-3 rounded-lg border-l-4 border-blue-400">
              <h4 className="font-semibold text-blue-900 mb-1">Thread Safety</h4>
              <p>
                The GIL protects refcount updates. This is why the GIL exists — to keep reference
                counting thread-safe.
              </p>
            </div>
            <div className="bg-amber-50 p-3 rounded-lg border-l-4 border-amber-400">
              <h4 className="font-semibold text-amber-900 mb-1">⚠️ Limitation</h4>
              <p>
                Cannot detect circular references:{' '}
                <code className="bg-amber-100 px-1 rounded">a.ref = b; b.ref = a</code> — without
                their names, both stay at refcount=1 until the cyclic GC frees them.
              </p>
            </div>
          </div>
        </ThemeCard>

        <ThemeCard>
          <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <span className="text-purple-500">🔄</span>
            Generational Cyclic GC
          </h3>
          <div className="space-y-3 text-sm text-gray-700">
            <div className="bg-purple-50 p-3 rounded-lg border-l-4 border-purple-400">
              <h4 className="font-semibold text-purple-900 mb-1">Generations</h4>
              <p>
                Most versions have three: Gen 0 (young, frequent), Gen 1 (middle), Gen 2 (old,
                rare). New objects start in Gen 0. Python 3.14.0 to 3.14.4 have two, and the
                free-threaded build has none.
              </p>
            </div>
            <div className="bg-purple-50 p-3 rounded-lg border-l-4 border-purple-400">
              <h4 className="font-semibold text-purple-900 mb-1">Thresholds</h4>
              <p>
                Gen 0 is due when allocations minus deallocations go above a limit: 700 up to Python
                3.12, 2000 since 3.13. With three generations, Gen 1 is due after more than 10 Gen-0
                runs. Gen 2 also needs enough new objects.
              </p>
            </div>
            <div className="bg-purple-50 p-3 rounded-lg border-l-4 border-purple-400">
              <h4 className="font-semibold text-purple-900 mb-1">How It Finds Unused Cycles</h4>
              <p>
                In the default build, it copies each count and subtracts the references between the
                objects. It keeps every object with a number above 0, and everything these objects
                lead to. It frees the rest.
              </p>
            </div>
            <div className="bg-green-50 p-3 rounded-lg border-l-4 border-green-400">
              <h4 className="font-semibold text-green-900 mb-1">✅ Promotion</h4>
              <p>
                Objects surviving a collection cycle promote to the next generation — long-lived
                objects are checked less often.
              </p>
            </div>
          </div>
        </ThemeCard>
      </div>

      {/* pymalloc Architecture */}
      <ThemeCard>
        <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <span className="text-cyan-500">🏗️</span>
          pymalloc Memory Allocator Architecture
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200 text-center">
            <div className="text-3xl mb-2">🏟️</div>
            <h4 className="font-bold text-blue-900 mb-1">Arena</h4>
            <p className="text-sm text-blue-800 font-medium">1 MiB (64-bit)</p>
            <p className="text-xs text-blue-700 mt-1">
              Allocated from OS via mmap/VirtualAlloc. Contains multiple pools.
            </p>
          </div>
          <div className="p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200 text-center">
            <div className="text-3xl mb-2">🏊</div>
            <h4 className="font-bold text-purple-900 mb-1">Pool</h4>
            <p className="text-sm text-purple-800 font-medium">16 KiB (64-bit)</p>
            <p className="text-xs text-purple-700 mt-1">
              Each pool serves one block size class. Pools are reused efficiently.
            </p>
          </div>
          <div className="p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200 text-center">
            <div className="text-3xl mb-2">🧱</div>
            <h4 className="font-bold text-green-900 mb-1">Block</h4>
            <p className="text-sm text-green-800 font-medium">16–512 bytes (64-bit)</p>
            <p className="text-xs text-green-700 mt-1">
              Fixed-size chunks. 32 size classes (16, 32, 48, ..., 512). Objects &gt;512 use malloc.
            </p>
          </div>
        </div>

        <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
          <h4 className="font-semibold text-gray-800 mb-2">Why pymalloc is fast</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-700">
            <div className="flex items-start gap-2">
              <span className="text-green-500 mt-0.5">✓</span>
              <p>
                <strong>Few system calls</strong> for small objects — most blocks come from pools
                that Python already has
              </p>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-green-500 mt-0.5">✓</span>
              <p>
                <strong>Size class matching</strong> — minimal internal fragmentation
              </p>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-green-500 mt-0.5">✓</span>
              <p>
                <strong>Free list per pool</strong> — O(1) alloc and dealloc
              </p>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-green-500 mt-0.5">✓</span>
              <p>
                <strong>One size per pool</strong> — a freed block fits the next object of that size
              </p>
            </div>
          </div>
        </div>
      </ThemeCard>

      {/* Common Issues & Best Practices */}
      <ThemeCard>
        <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <span className="text-red-500">⚠️</span>
          Common Memory Issues & Solutions
        </h3>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <h4 className="font-semibold text-red-900 mb-2 flex items-center gap-1.5">
                <span>🔴</span> Memory Leaks
              </h4>
              <p className="text-sm text-red-800 mb-2">
                Objects that something still references: global caches that grow without a limit, or
                forgotten event listeners. An unused cycle isn&apos;t a leak. The collector frees
                it.
              </p>
              <div className="text-xs bg-red-100 p-2 rounded-lg">
                <strong>Fix:</strong> Remove references that you no longer need, use{' '}
                <code>weakref</code> for caches, use context managers, profile with{' '}
                <code>tracemalloc</code>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <h4 className="font-semibold text-amber-900 mb-2 flex items-center gap-1.5">
                <span>🟡</span> GC Pauses
              </h4>
              <p className="text-sm text-amber-800 mb-2">
                Full Gen-2 collections can cause latency spikes in real-time applications.
              </p>
              <div className="text-xs bg-amber-100 p-2 rounded-lg">
                <strong>Fix:</strong> Tune thresholds with <code>gc.set_threshold()</code>, disable
                GC in hot paths, use <code>gc.freeze()</code> in 3.7+
              </div>
            </div>

            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
              <h4 className="font-semibold text-orange-900 mb-2 flex items-center gap-1.5">
                <span>🟠</span> Memory Fragmentation
              </h4>
              <p className="text-sm text-orange-800 mb-2">
                Arenas can&apos;t be freed until all pools are empty. RSS stays high even after
                freeing objects.
              </p>
              <div className="text-xs bg-orange-100 p-2 rounded-lg">
                <strong>Fix:</strong> Reuse objects, use <code>__slots__</code> on classes, prefer
                arrays/numpy over lists of objects
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <h4 className="font-semibold text-blue-900 mb-2 flex items-center gap-1.5">
                <span>🔵</span> Large Object Overhead
              </h4>
              <p className="text-sm text-blue-800 mb-2">
                Objects &gt;512 bytes bypass pymalloc and use system malloc, which is slower.
              </p>
              <div className="text-xs bg-blue-100 p-2 rounded-lg">
                <strong>Fix:</strong> Use <code>numpy</code> arrays for large numeric data,
                memory-map files with <code>mmap</code>, use generators instead of lists
              </div>
            </div>
          </div>

          <div className="bg-green-50 border border-green-200 rounded-xl p-4">
            <h4 className="font-semibold text-green-900 mb-3">✅ Best Practices Checklist</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div className="flex items-start gap-2">
                <span className="text-green-600 font-bold mt-0.5">1.</span>
                <div>
                  <h5 className="font-medium text-green-900">Use Context Managers</h5>
                  <p className="text-green-800 text-xs">
                    Ensure cleanup with <code>with</code> statements for files, connections, locks
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-green-600 font-bold mt-0.5">2.</span>
                <div>
                  <h5 className="font-medium text-green-900">Use __slots__ on Classes</h5>
                  <p className="text-green-800 text-xs">
                    Less memory per instance, because there is no __dict__. With 3 attributes, about
                    40% less on Python 3.11 to 3.14
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-green-600 font-bold mt-0.5">3.</span>
                <div>
                  <h5 className="font-medium text-green-900">Prefer Generators</h5>
                  <p className="text-green-800 text-xs">
                    Use <code>yield</code> for large sequences — O(1) memory vs O(n)
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-green-600 font-bold mt-0.5">4.</span>
                <div>
                  <h5 className="font-medium text-green-900">Profile Regularly</h5>
                  <p className="text-green-800 text-xs">
                    Use <code>tracemalloc</code>, <code>memory_profiler</code>,{' '}
                    <code>objgraph</code> to find leaks
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ThemeCard>
    </>
  );

  const sidebarContent = (
    <>
      <ThemeCard>
        <h3 className="text-lg font-bold text-gray-900 mb-4">Memory Architecture</h3>
        <div className="text-sm text-gray-600 space-y-3">
          <div className="bg-blue-50 p-2.5 rounded-lg">
            <h4 className="font-medium text-blue-900 mb-0.5">Reference Counting</h4>
            <p className="text-xs">Primary mechanism. Immediate deallocation at refcount=0.</p>
          </div>
          <div className="bg-purple-50 p-2.5 rounded-lg">
            <h4 className="font-medium text-purple-900 mb-0.5">Cyclic GC</h4>
            <p className="text-xs">
              Handles circular refs. When it runs depends on thresholds and on the Python version.
            </p>
          </div>
          <div className="bg-cyan-50 p-2.5 rounded-lg">
            <h4 className="font-medium text-cyan-900 mb-0.5">pymalloc</h4>
            <p className="text-xs">Arena → Pool → Block. Fast allocation for objects ≤512 bytes.</p>
          </div>
        </div>
      </ThemeCard>

      <ThemeCard>
        <h3 className="text-lg font-bold text-gray-900 mb-4">Key Numbers (64-bit)</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between items-center py-1.5 border-b border-gray-100">
            <span className="text-gray-600">GC Generations</span>
            <span className="font-bold text-blue-700">3 (2 in 3.14.0–3.14.4)</span>
          </div>
          <div className="flex justify-between items-center py-1.5 border-b border-gray-100">
            <span className="text-gray-600">Gen 0 Threshold</span>
            <span className="font-bold text-green-700">700, since 3.13: 2000</span>
          </div>
          <div className="flex justify-between items-center py-1.5 border-b border-gray-100">
            <span className="text-gray-600">Arena Size</span>
            <span className="font-bold text-purple-700">1 MiB</span>
          </div>
          <div className="flex justify-between items-center py-1.5 border-b border-gray-100">
            <span className="text-gray-600">Pool Size</span>
            <span className="font-bold text-indigo-700">16 KiB</span>
          </div>
          <div className="flex justify-between items-center py-1.5 border-b border-gray-100">
            <span className="text-gray-600">Block Sizes</span>
            <span className="font-bold text-cyan-700">16–512 B</span>
          </div>
          <div className="flex justify-between items-center py-1.5">
            <span className="text-gray-600">Size Classes</span>
            <span className="font-bold text-amber-700">32</span>
          </div>
        </div>
      </ThemeCard>

      <ThemeCard>
        <h3 className="text-lg font-bold text-gray-900 mb-4">Useful Tools</h3>
        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
            <span className="text-blue-500">📊</span>
            <div>
              <span className="font-medium">tracemalloc</span>
              <span className="text-gray-500 ml-1">— allocation tracing</span>
            </div>
          </div>
          <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
            <span className="text-purple-500">🔄</span>
            <div>
              <span className="font-medium">gc module</span>
              <span className="text-gray-500 ml-1">— GC control</span>
            </div>
          </div>
          <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
            <span className="text-green-500">🔗</span>
            <div>
              <span className="font-medium">weakref</span>
              <span className="text-gray-500 ml-1">— non-owning refs</span>
            </div>
          </div>
          <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
            <span className="text-amber-500">📈</span>
            <div>
              <span className="font-medium">sys.getsizeof()</span>
              <span className="text-gray-500 ml-1">— object sizes</span>
            </div>
          </div>
          <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
            <span className="text-red-500">🔍</span>
            <div>
              <span className="font-medium">objgraph</span>
              <span className="text-gray-500 ml-1">— reference graphs</span>
            </div>
          </div>
          <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
            <span className="text-cyan-500">🧪</span>
            <div>
              <span className="font-medium">memory_profiler</span>
              <span className="text-gray-500 ml-1">— line-by-line</span>
            </div>
          </div>
        </div>
      </ThemeCard>
    </>
  );

  return (
    <SectionLayout
      section="python"
      hero={heroContent}
      fullWidth={story}
      mainContent={mainContent}
      sidebar={sidebarContent}
    />
  );
};

export default MemoryManagement;
