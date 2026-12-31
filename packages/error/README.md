# @doublestd/error

In JavaScript anything can be thrown, so a `catch (e)` gives you `unknown`, and there's no built-in
way to get an error back as a value. `@doublestd/error` adds the two missing pieces:

- `attempt` runs a function or awaits a promise and returns the `Error` instead of throwing it.
- `toError` turns any caught value into a real `Error`, keeping the original as `cause`.

## Install

```sh
npm install @doublestd/error
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { attempt, toError } from "@doublestd/error";

const config = attempt(() => JSON.parse(text)); // any | Error, synchronous
if (config instanceof Error) return;

const res = await attempt(fetch(url)); // Response | Error
if (res instanceof Error) return;

const data = await attempt(async () => (await res.json()) as Data); // Data | Error

try {
  legacy();
} catch (e) {
  const error = toError(e); // Error, whatever was thrown
  console.error(error.message);
}
```

## API

### `attempt(fn | promise)`

| Input                  | Returns               |
| ---------------------- | --------------------- |
| `() => T`              | `T \| Error`          |
| `() => PromiseLike<T>` | `Promise<T \| Error>` |
| `PromiseLike<T>`       | `Promise<T \| Error>` |

What is thrown or rejected goes through `toError`. A promise-returning function that throws before
returning its promise gives the `Error` synchronously, so `await` the result rather than chaining
`.then`. If the value itself can be an `Error`, `instanceof Error` can't tell the two apart: use
`try`/`catch` there.

### `toError(value)`

| Value                                                      | Returns                                                                    |
| ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| An `Error`, also from another realm (`vm`, worker, iframe) | The same object                                                            |
| A string                                                   | `new Error(value, { cause: value })`                                       |
| Anything else                                              | `new Error("Non-error value thrown: <inspected value>", { cause: value })` |

Never throws, even for a value whose inspection throws. Error-like objects (`{ name, message }`) are
not errors and get wrapped.

## If Node.js adds it

doublestd fills gaps in Node.js. If Node.js ships an official API that does the same job as a
function in this package, that function may be deprecated and then removed from `@doublestd/error` in a
later major version, with the changelog pointing to the built-in replacement.
