/**
 * Which decorators the Playground refuses to run, seen from a learner's TypeScript. The code
 * is compiled and its types are read by the worker Monaco ships (`monacoForTests.ts`).
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createMonacoForTests } from './monacoForTests';
import { isTypedAsNewer } from './newerDecorators';
import { transpileTypeScript } from './transpileTypeScript';

const holder = vi.hoisted(() => ({ monaco: null as unknown }));
vi.mock('@monaco-editor/react', () => ({ loader: { init: async () => holder.monaco } }));

beforeAll(() => {
  holder.monaco = createMonacoForTests().monaco;
});

const onMethod = (decorator: string, at = '@log') =>
  `${decorator}\nclass A {\n  ${at}\n  run(n: number) { return n; }\n}`;
const onField = (decorator: string, at = '@log') => `${decorator}\nclass A {\n  ${at}\n  x = 1;\n}`;
const onClass = (decorator: string, at = '@log') => `${decorator}\n${at}\nclass A {}`;

describe('a newer decorator is refused', () => {
  it.each<[string, string]>([
    [
      'untyped, reading the name of its context',
      onMethod(`function log(value, context) {
        const name = String(context.name);
        return function (...args) { console.log(name); return value.call(this, ...args); };
      }`),
    ],
    [
      'with a context typed any',
      onMethod(`function log(value: any, context: any) {
        console.log(context.kind);
      }`),
    ],
    [
      'that takes its context apart in the parameters',
      onMethod(`const log = (value: any, { kind, name }: any) => { console.log(kind, name); };`),
    ],
    [
      'that takes its context apart in the body',
      onMethod(`function log(value: any, context: any) { const { name } = context; }`),
    ],
    [
      'that adds an initializer',
      onMethod(`function log(value: any, ctx: any) {
        ctx.addInitializer(function (this: any) { this.run = this.run.bind(this); });
      }`),
    ],
    [
      'that ignores its context and calls the method',
      onMethod(`function log(value: any, context: any) {
        return function (this: any, ...args: any[]) { return value.apply(this, args); };
      }`),
    ],
    [
      'with one parameter, that calls the method',
      onMethod(`const log = (value: any) => function (this: any, n: number) {
        return value.call(this, n) * 2;
      };`),
    ],
    [
      'that replaces the method without calling it',
      onMethod(`function log(value: any, _context: any) {
        function replacement() { return 0; }
        return replacement;
      }
      function other() { function replacement() {} return replacement; }`),
    ],
    [
      'made by a factory',
      onMethod(
        `function log(prefix: string) {
          return function actual(value: any, context: any) { console.log(prefix, context.name); };
        }`,
        "@log('info')"
      ),
    ],
    [
      'made by a factory that names what it returns',
      onMethod(
        `const log = (prefix: string) => {
          const decorator = (value: any, context: any) => { console.log(prefix, context.name); };
          return decorator;
        };`,
        "@log('info')"
      ),
    ],
    [
      'on a field, returning an initializer',
      onField(`const log = (_: any, context: any) => (initial: number) => initial * 2;`),
    ],
    [
      'on a class, reading its context',
      onClass(`function log(value: any, context: any) { console.log(context.name); }`),
    ],
    ['written in place', onMethod('', '@((value: any, context: any) => { context.name; })')],
    [
      'typed, with nothing else to tell by',
      onMethod(`function log(value: Function, context: ClassMethodDecoratorContext) {}`),
    ],
    [
      'typed with type arguments',
      onMethod(`function log<This, Args extends any[], Return>(
        target: (this: This, ...args: Args) => Return,
        context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Return>
      ) {}`),
    ],
    [
      'typed, made by a factory',
      onMethod(
        `function log(prefix: string) {
          return (value: Function, context: ClassMethodDecoratorContext) => {};
        }`,
        "@log('info')"
      ),
    ],
    [
      'typed, reached through an object',
      onMethod(
        `const tools = { log(value: Function, context: DecoratorContext) {} };`,
        '@tools.log'
      ),
    ],
  ])('%s', async (_name, source) => {
    const line = source.split('\n').findIndex((text) => /^\s*@/.test(text)) + 1;
    expect(await transpileTypeScript(source)).toEqual({
      ok: false,
      message: expect.stringContaining('older kind: (target, propertyKey, descriptor)'),
      line,
    });
  });
});

describe('any other decorator runs', () => {
  const OLDER = `function log(target: any, key: string, descriptor: PropertyDescriptor) {
    const original = descriptor.value;
    descriptor.value = function (...args: any[]) { return original.apply(this, args); };
  }`;

  it.each<[string, string]>([
    [
      'with a newer type in a comment',
      onMethod(`// Newer: (value: any, context: ClassMethodDecoratorContext) => context.name
      /* @log context: ClassMethodDecoratorContext */
      ${OLDER}`),
    ],
    [
      'with a newer type in a comment on its own line',
      onMethod(OLDER, '/* @log context: ClassMethodDecoratorContext */ @log'),
    ],
    [
      'with a newer type in strings',
      onMethod(`console.log("context: ClassMethodDecoratorContext", \`@log context: ClassMethodDecoratorContext \${1}\`);
      ${OLDER}`),
    ],
    [
      'next to a newer one that nothing applies',
      onMethod(`function unused(value: any, context: ClassMethodDecoratorContext) { context.name; }
      ${OLDER}`),
    ],
    [
      'with a context as its third parameter',
      onMethod(
        `function log(value: any, context: any, descriptor: any) { descriptor.value.call; }`
      ),
    ],
    ['with two parameters', onField(`function log(target: any, key: string) { target[key]; }`)],
    [
      'with a key that is called context',
      onMethod(`const names: string[] = [];
      function log(target: any, context: any) { names.push(context); }`),
    ],
    [
      'with a key it reads string members of',
      onField(
        `function log(target: any, key: string) { console.log(key.length, key.toUpperCase()); }`
      ),
    ],
    [
      'that returns a descriptor',
      onMethod(`function log(target: any, context: any) {
        return { value() { return target.constructor.name; }, configurable: true };
      }`),
    ],
    [
      'that asks which way it was called',
      onMethod(`function log(value: any, context: any) {
        if (typeof context === 'object') return function () { return context.name; };
      }`),
    ],
    [
      'that reads its arguments',
      onMethod(`function log(value: any, context: any) {
        if (arguments.length === 2) console.log(context.name);
      }`),
    ],
    [
      'typed for both ways',
      onMethod(
        `function log(value: any, key: string | ClassMethodDecoratorContext) {}
      function also(value: any, key: ClassMethodDecoratorContext | string) {}`,
        '@log @also'
      ),
    ],
    [
      'with a signature for each way',
      onMethod(`function log(value: Function, context: ClassMethodDecoratorContext): any;
      function log(target: any, key: string, descriptor: PropertyDescriptor): any;
      function log(...args: any[]): any {}`),
    ],
    [
      'made from a newer one by an adapter',
      onMethod(
        `const adapt = (newer: (value: any, context: ClassMethodDecoratorContext) => any) =>
          (target: any, key: string, descriptor: PropertyDescriptor) => {};`,
        '@adapt((value, context) => { context.name; })'
      ),
    ],
    [
      'on a class, working the same either way',
      onClass(
        `const log = (value: any, context: any) => class extends value { extra = 1; } as any;`
      ),
    ],
    [
      'whose class has a method named call',
      `function log(target: any, key: string) { target.call(); }
      class A { @log run() {} call() {} }`,
    ],
    [
      'with a parameter decorator',
      `const log = (target: any, key: any, index: number) => {};
      class A { run(@log name: string) {} }`,
    ],
    [
      'where a name inside it hides the parameter',
      onMethod(`function log(value: any, context: any) {
        [{ name: 'x' }].forEach((context) => console.log(context.name));
      }`),
    ],
  ])('%s', async (_name, source) => {
    expect(await transpileTypeScript(source)).toMatchObject({ ok: true });
  });
});

describe('isTypedAsNewer', () => {
  it.each([
    ['function log(value: any, context: ClassFieldDecoratorContext): void', 0, true],
    ['const log: <T>(value: T, context: DecoratorContext) => void', 0, true],
    ['(method) Tools.log(value: any, context: ClassDecoratorContext<typeof A>): void', 0, true],
    [
      'function log(a: string): (value: any, context: ClassMethodDecoratorContext) => void',
      1,
      true,
    ],
    // Applied without its call, the factory is the decorator
    [
      'function log(a: string): (value: any, context: ClassMethodDecoratorContext) => void',
      0,
      false,
    ],
    ['function log(value: any, context?: ClassMethodDecoratorContext | undefined): void', 0, false],
    ['function log(value: any, context: MyClassMethodDecoratorContext): void', 0, false],
    ['const log: MethodDecorator', 0, false],
    ['', 0, false],
  ])('%s, called %i times: %s', (shown, calls, expected) => {
    expect(isTypedAsNewer(shown, calls)).toBe(expected);
  });
});
