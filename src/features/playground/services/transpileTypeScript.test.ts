/**
 * Compiles with the TypeScript worker Monaco ships (`monacoForTests.ts`), so these tests see
 * the JavaScript a learner's run gets.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ts from 'typescript';
import { createMonacoForTests } from './monacoForTests';
import { examples } from '../utils/examples';

const holder = vi.hoisted(() => ({ monaco: null as unknown }));
vi.mock('@monaco-editor/react', () => ({ loader: { init: async () => holder.monaco } }));

let fake: ReturnType<typeof createMonacoForTests>;
let service: typeof import('./transpileTypeScript');

beforeEach(async () => {
  // The service remembers which options it has set: each test starts on a fresh one
  vi.resetModules();
  fake = createMonacoForTests();
  holder.monaco = fake.monaco;
  service = await import('./transpileTypeScript');
});

afterEach(() => {
  // Nothing may be left behind in the editor
  expect(fake.monaco.editor.getModels()).toHaveLength(0);
});

async function compile(source: string) {
  const result = await service.transpileTypeScript(source);
  if (!result.ok) throw new Error(result.message);
  return result;
}

/** The source line of the first emitted line that contains `text` */
function sourceLineOf(result: Awaited<ReturnType<typeof compile>>, text: string): number {
  const index = result.code.split('\n').findIndex((line) => line.includes(text));
  expect(index).toBeGreaterThanOrEqual(0);
  return result.mapLine(index + 1);
}

describe('transpileTypeScript without decorators', () => {
  /** What the Playground compiled to before it ran decorators */
  const plainEmit = (source: string): string =>
    ts
      .transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
      })
      .outputText.trimEnd();

  it.each([
    [
      'class fields',
      'class A {\n  x = 1;\n  static y: number = 2;\n  #z?: string;\n  w!: number;\n}',
    ],
    ['async code', 'const f = async (n: number) => {\n  await null;\n  return n ?? 1;\n};\nf(1);'],
    ['an enum', 'enum Color { Red, Green }\nconsole.log(Color.Green);'],
    ['a namespace', 'namespace N { export const a = 1; }\nconsole.log(N.a);'],
    ['parameter properties', 'class P {\n  constructor(public name: string) {}\n}'],
    ...examples
      .filter((example) => example.language === 'typescript')
      .map((example) => [`the example "${example.title}"`, example.code]),
  ])('compiles %s as before', async (_name, source) => {
    const result = await compile(source);
    expect(result.code.trimEnd()).toBe(plainEmit(source));
    expect(result.addedNames).toEqual([]);
    expect(fake.counts.workers).toBe(1);
  });

  it('reports a syntax error with its line', async () => {
    expect(await service.transpileTypeScript('const a = 1;\nconst = 2;')).toMatchObject({
      ok: false,
      line: 2,
    });
  });
});

describe('transpileTypeScript with decorators', () => {
  const METHOD = [
    'function log(target: any, key: string, descriptor: PropertyDescriptor) {}', // 1
    'class A {',
    '  x = 1;',
    '  @log', // 4
    '  @log',
    '  run() {}', // 6
    '}',
  ].join('\n');

  it('leaves no decorator and no helper in the code', async () => {
    const { code } = await compile(METHOD);
    expect(code).not.toContain('@');
    expect(code).toContain('__decorate([');
    expect(code).not.toContain('var __decorate');
  });

  it('puts the call of the decorators on the line of the first one', async () => {
    expect(sourceLineOf(await compile(METHOD), '__decorate([')).toBe(4);
  });

  it('puts the call for a class and for a parameter on the line of its decorator', async () => {
    const result = await compile(
      [
        'const c = (target: Function) => {};', // 1
        'const p = (target: any, key: string, index: number) => {};',
        '@c', // 3
        'class A {',
        '  run(', // 5
        '    @p name: string', // 6
        '  ) {}',
        '}',
      ].join('\n')
    );
    expect(sourceLineOf(result, 'A.prototype, "run"')).toBeGreaterThan(0);
    expect(sourceLineOf(result, '__decorate([')).toBe(6);
    expect(sourceLineOf(result, 'A = __decorate([')).toBe(3);
  });

  it('keeps fields as fields when only a method is decorated', async () => {
    const { code } = await compile(METHOD);
    expect(code).toMatch(/^ {4}x = 1;$/m);
    expect(fake.counts.workers).toBe(1);
  });

  it('assigns fields in the constructor when one is decorated, and goes back after', async () => {
    const field = 'const d = (t: any, k: string) => {};\nclass A {\n  @d x = 1;\n  y: any;\n}';
    const { code } = await compile(field);
    expect(code).toContain('this.x = 1;');
    expect(code).not.toMatch(/^\s*y;$/m);
    expect(fake.counts.workers).toBe(2);

    // The same kind of code again costs no restart
    await compile(field);
    expect(fake.counts.workers).toBe(2);

    expect((await compile('class B {\n  x = 1;\n}')).code).toMatch(/^ {4}x = 1;$/m);
    expect(fake.counts.workers).toBe(3);
  });

  it('names the variable the compiler adds for a class that mentions itself', async () => {
    const result = await compile(
      'const c = (t: Function) => {};\n@c\nclass Db {\n  static make() { return new Db(); }\n}'
    );
    expect(result.code).toContain('var Db_1;');
    expect(result.addedNames).toEqual(['Db_1']);
  });

  it('says so when a decorator is of the newer kind', async () => {
    const result = await service.transpileTypeScript(
      [
        'function log(', // 1
        '  value: Function,',
        '  context: ClassMethodDecoratorContext', // 3
        ') {}',
        'class A { @log run() {} }',
      ].join('\n')
    );
    expect(result).toMatchObject({ ok: false, line: 3 });
    expect(result).toHaveProperty('message', expect.stringContaining('older kind'));
  });
});

describe('prepareTypeScript', () => {
  const DECORATED = [
    'function log(target: any, key: string, descriptor: PropertyDescriptor) {',
    "  Reflect.defineMetadata('logged', true, target, key);",
    '  return descriptor;',
    '}',
    'class A { @log run() { return 1; } }',
  ].join('\n');

  it('keeps the editor from underlining a decorator that runs', async () => {
    expect(await fake.underlined(DECORATED)).not.toEqual([]);
    service.prepareTypeScript(fake.monaco as never);
    expect(await fake.underlined(DECORATED)).toEqual([]);
  });

  it('sets the options once, and a run uses the same worker', async () => {
    service.prepareTypeScript(fake.monaco as never);
    const options = fake.getOptions();
    service.prepareTypeScript(fake.monaco as never);
    await compile(DECORATED);
    expect(fake.getOptions()).toBe(options);
    expect(fake.counts.workers).toBe(1);
  });

  it('does nothing where the editor has no TypeScript', () => {
    expect(() => service.prepareTypeScript({ editor: {} } as never)).not.toThrow();
  });
});
