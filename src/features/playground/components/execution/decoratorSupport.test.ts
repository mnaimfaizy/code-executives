import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { decoratorSupportSource } from './decoratorSupport';

// Installed from its source, as the sandbox does, so a use of module scope would fail here
(0, eval)(`(${decoratorSupportSource})(globalThis)`);

/** Compile with or without the compiler's own helpers and return what the code logs */
function run(source: string, noEmitHelpers: boolean): string[] {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ESNext,
      experimentalDecorators: true,
      useDefineForClassFields: false,
      noEmitHelpers,
    },
  });
  const logged: string[] = [];
  new Function('log', outputText)((...args: unknown[]) => logged.push(args.map(String).join(' ')));
  return logged;
}

describe('the decorator helpers', () => {
  it.each([
    [
      'order: factories top down, decorators bottom up, parameters before methods, class last',
      `const d = (name: string) => { log('make', name); return (...args: any[]) => { log('run', name, args.length, args[1], args[2]); }; };
       @d('class1') @d('class2')
       class A {
         @d('field') x = 1;
         @d('method1') @d('method2') run(@d('p0') a: any, @d('p1') b: any) {}
         @d('static') static make() {}
         @d('getter') get y() { return 1; }
         constructor(@d('cp') a: any) {}
       }`,
    ],
    [
      'a method decorator that changes its descriptor, and one that returns another',
      `const twice = (t: any, k: string, d: any) => { const f = d.value; d.value = function (n: number) { return f.call(this, n) * 2; }; };
       const plusOne = (t: any, k: string, d: any) => ({ ...d, value(n: number) { return d.value.call(this, n) + 1; } });
       class A { by = 3; @twice @plusOne run(n: number) { return n * this.by; } }
       log(new A().run(5));`,
    ],
    [
      'a class decorator that replaces the class',
      `const named = (c: any) => class extends c { name = 'replaced'; } as any;
       @named class A { name = 'own'; static same() { return A; } }
       log(new A().name, A.same() === A);`,
    ],
    [
      'a field decorator that puts an accessor on the prototype',
      `const shout = (t: any, k: string) => { let v: any; Object.defineProperty(t, k, { get: () => v, set: (n) => { v = n + '!'; } }); };
       class A { @shout word = 'hey'; }
       log(new A().word);`,
    ],
  ])("work like TypeScript's own: %s", (_name, source) => {
    const own = run(source, false);
    expect(own.length).toBeGreaterThan(0);
    expect(run(source, true)).toEqual(own);
  });

  it('fail with the reason when a decorator is not a function', () => {
    expect(() => run('const no: any = 1; @no class A {}', true)).toThrow('is not a function');
  });

  it('are not listed among the global names', () => {
    expect(Object.keys(globalThis)).not.toContain('__decorate');
    expect(Object.keys(Reflect)).not.toContain('getMetadata');
  });
});

describe('the metadata functions', () => {
  const metadata = Reflect as unknown as Record<string, (...args: unknown[]) => unknown>;

  it('keep the metadata of a class, a member and another key apart', () => {
    class A {}
    metadata.defineMetadata('role', 'class', A);
    metadata.defineMetadata('role', 'method', A.prototype, 'run');
    expect(metadata.getMetadata('role', A)).toBe('class');
    expect(metadata.getMetadata('role', A.prototype, 'run')).toBe('method');
    expect(metadata.getMetadata('role', A.prototype)).toBeUndefined();
    expect(metadata.getMetadata('other', A)).toBeUndefined();
  });

  it('look up the prototype chain, except the "own" ones', () => {
    class Base {}
    class Derived extends Base {}
    metadata.defineMetadata('role', undefined, Base.prototype, 'run');
    expect(metadata.hasMetadata('role', Derived.prototype, 'run')).toBe(true);
    expect(metadata.hasOwnMetadata('role', Derived.prototype, 'run')).toBe(false);
    metadata.defineMetadata('role', 'near', Derived.prototype, 'run');
    expect(metadata.getMetadata('role', Derived.prototype, 'run')).toBe('near');
    expect(metadata.getOwnMetadata('role', Derived.prototype, 'run')).toBe('near');
    expect(metadata.getOwnMetadata('role', Base.prototype, 'run')).toBeUndefined();
  });
});
