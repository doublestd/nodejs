# @doublestd/async

Giving a `*Sync` function an async twin (`parseJson` / `parseJsonSync`) means writing the same
wrapper every time, with the parameter types copied by hand. `@doublestd/async` adds `toAsync`,
which does it in one call and keeps the types.

## Install

```sh
npm install @doublestd/async
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { toAsync } from "@doublestd/async";

export function formatDateSync(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export const formatDate = toAsync(formatDateSync); // (date: Date) => Promise<string>

await formatDate(new Date());
```

## API

### `toAsync(fn)`

Returns a function with `fn`'s parameters that calls `fn` and returns a `Promise` of its result.
`toAsync(fn)(...args)` is
[`Promise.try(fn, ...args)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/try).

| Behaviour                   | Details                                                                                            |
| --------------------------- | -------------------------------------------------------------------------------------------------- |
| When `fn` runs              | Right away, synchronously, when the wrapper is called; not on a later tick.                        |
| When `fn` throws            | The wrapper returns a rejected promise. It never throws synchronously.                             |
| When `fn` returns a promise | It is flattened: the result is `Promise<T>`, not `Promise<Promise<T>>`, in the types too.          |
| `this`                      | `fn` is called without one. Pass `obj.method.bind(obj)` for a method.                              |
| Types                       | Parameters and generic type parameters are kept. An overloaded `fn` keeps only its last signature. |

#### It doesn't make work non-blocking

`fn` still runs on the main thread, so a slow `fn` blocks the event loop just as much as before.
Only use `toAsync` when the async version does exactly what the sync one does. Write the async
version by hand when it should do something different:

- read files with `fs/promises` instead of `readFileSync`,
- `await` an async step the sync version can't (such as a Standard Schema that validates
  asynchronously),
- move CPU-heavy work to a `Worker`.

## If Node.js adds it

doublestd fills gaps in Node.js. If Node.js ships an official API that does the same job as a
function in this package, that function may be deprecated and then removed from `@doublestd/async` in a
later major version, with the changelog pointing to the built-in replacement.
