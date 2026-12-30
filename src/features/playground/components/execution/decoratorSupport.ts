/**
 * What compiled decorators need while the learner's code runs.
 *
 * The TypeScript compiler turns `@log` into a call of `__decorate`, and a parameter's
 * decorator into one of `__param`. It is told not to write those helpers into the code
 * (`services/transpileTypeScript.ts`), so that neither the steps nor the Console show code
 * the learner did not write. The sandbox has them instead, and they behave as TypeScript's own.
 *
 * Decorators are often taught together with the `reflect-metadata` package, which code in the
 * Playground cannot import. `Reflect` therefore gets the package's functions to define and
 * read metadata.
 *
 * `installDecoratorSupport` is ONE self-contained function: the sandbox script embeds its
 * `toString()`, so it may use nothing from module scope.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

export function installDecoratorSupport(scope: object): void {
  const define = (target: object, name: string, value: unknown): void => {
    // Not enumerable, like the built-ins, and replaceable by the learner's own code
    Object.defineProperty(target, name, {
      value,
      writable: true,
      configurable: true,
      enumerable: false,
    });
  };

  // A class gets (decorators, class); a method or accessor gets a `null` descriptor, which
  // stands for the one it has; a field gets `undefined`, because it has none
  define(
    scope,
    '__decorate',
    function (decorators: any[], target: any, key?: PropertyKey, descriptor?: any) {
      const ofClass = arguments.length < 3;
      let result = ofClass
        ? target
        : descriptor === null
          ? Object.getOwnPropertyDescriptor(target, key as PropertyKey)
          : descriptor;
      // The decorator nearest to the declaration runs first
      for (let i = decorators.length - 1; i >= 0; i--) {
        const decorator = decorators[i];
        if (!decorator) continue;
        result = (ofClass ? decorator(result) : decorator(target, key, result)) || result;
      }
      if (!ofClass && result) Object.defineProperty(target, key as PropertyKey, result);
      return result;
    }
  );

  define(scope, '__param', (index: number, decorator: any) => (target: any, key?: PropertyKey) => {
    decorator(target, key, index);
  });

  // The metadata of a class, a prototype or one of their members, by metadata key
  const store = new WeakMap<object, Map<PropertyKey | undefined, Map<unknown, unknown>>>();
  const own = (target: object, member?: PropertyKey) => store.get(target)?.get(member);
  /** The nearest metadata map with this key, looking up the prototype chain */
  const find = (key: unknown, target: object, member?: PropertyKey) => {
    for (let at: object | null = target; at; at = Object.getPrototypeOf(at)) {
      const found = own(at, member);
      if (found?.has(key)) return found;
    }
    return undefined;
  };

  define(
    Reflect,
    'defineMetadata',
    (key: unknown, value: unknown, target: object, member?: PropertyKey) => {
      let members = store.get(target);
      if (!members) store.set(target, (members = new Map()));
      let metadata = members.get(member);
      if (!metadata) members.set(member, (metadata = new Map()));
      metadata.set(key, value);
    }
  );
  define(Reflect, 'getMetadata', (key: unknown, target: object, member?: PropertyKey) =>
    find(key, target, member)?.get(key)
  );
  define(Reflect, 'hasMetadata', (key: unknown, target: object, member?: PropertyKey) =>
    Boolean(find(key, target, member))
  );
  define(Reflect, 'getOwnMetadata', (key: unknown, target: object, member?: PropertyKey) =>
    own(target, member)?.get(key)
  );
  define(Reflect, 'hasOwnMetadata', (key: unknown, target: object, member?: PropertyKey) =>
    Boolean(own(target, member)?.has(key))
  );
}

/** The function as source, for the sandbox script: `(${source})(window)` installs it. */
export const decoratorSupportSource: string = installDecoratorSupport.toString();

/** Types for the metadata functions above, so that the editor knows them too */
export const REFLECT_METADATA_TYPES = `declare namespace Reflect {
  function defineMetadata(metadataKey: any, metadataValue: any, target: object, propertyKey?: string | symbol): void;
  function getMetadata(metadataKey: any, target: object, propertyKey?: string | symbol): any;
  function hasMetadata(metadataKey: any, target: object, propertyKey?: string | symbol): boolean;
  function getOwnMetadata(metadataKey: any, target: object, propertyKey?: string | symbol): any;
  function hasOwnMetadata(metadataKey: any, target: object, propertyKey?: string | symbol): boolean;
}
`;
