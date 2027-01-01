# doublestd

The features you'd expect Node.js to have, but it doesn't, in one install. Each package is
available as a subpath.

## Install

```sh
npm install doublestd
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { safeFetch, safeUrl } from "doublestd/fetch";
```

This is the same as importing from `@doublestd/fetch`.

`safeFetch` only fetches `http:` and `https:` URLs. Node's `fetch` also reads `data:` and `blob:`
URLs; `safeFetch` returns a `ProtocolError` for them, and for any other scheme, before any DNS
lookup. See [URL schemes](https://github.com/doublestd/nodejs/tree/main/packages/fetch#url-schemes-only-http-and-https).

## Subpaths

| Subpath           | Package                                                                            | Description                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `doublestd/fetch` | [`@doublestd/fetch`](https://github.com/doublestd/nodejs/tree/main/packages/fetch) | `fetch` that's safe to call with untrusted URLs: SSRF guard, redirect checks, size limits and JSON validation.                                |
| `doublestd/async` | [`@doublestd/async`](https://github.com/doublestd/nodejs/tree/main/packages/async) | Turn a synchronous function into one that returns a Promise, with its parameter types kept.                                                   |
| `doublestd/env`   | [`@doublestd/env`](https://github.com/doublestd/nodejs/tree/main/packages/env)     | Validate process.env with any Standard Schema library and get typed config back, with errors as values.                                       |
| `doublestd/error` | [`@doublestd/error`](https://github.com/doublestd/nodejs/tree/main/packages/error) | Turn thrown values into returned errors: attempt() for sync and async code, and toError() for unknown catch values.                           |
| `doublestd/json`  | [`@doublestd/json`](https://github.com/doublestd/nodejs/tree/main/packages/json)   | JSON, JSONC and JSONL parsers, file readers and a JSONL stream reader that return errors as values, with optional Standard Schema validation. |
| `doublestd/path`  | [`@doublestd/path`](https://github.com/doublestd/nodejs/tree/main/packages/path)   | Join untrusted path segments onto a base directory without escaping it, through `..` or symlinks, with errors as values.                      |
| `doublestd/toml`  | [`@doublestd/toml`](https://github.com/doublestd/nodejs/tree/main/packages/toml)   | TOML parser and file reader that returns errors as values, with optional Standard Schema validation.                                          |
| `doublestd/yaml`  | [`@doublestd/yaml`](https://github.com/doublestd/nodejs/tree/main/packages/yaml)   | YAML parser and file reader, including multi-document streams, that returns errors as values, with optional Standard Schema validation.       |

The root export holds each package as a namespace, named after its subpath. Subpath imports are
still the recommended form: they load only that package.

```ts
import { fetch, json } from "doublestd";

const res = await fetch.safeFetch(fetch.safeUrl`https://example.com`);
const config = await json.parseJsonc(text);
```

Each package keeps its own error classes, so `fetch.ValidationError` and `json.ValidationError`
are different classes. With ESM and a bundler, the namespaces you don't use are tree-shaken.

The `fetch` namespace shadows the global `fetch` in that module. Rename it if you need both:
`import { fetch as std } from "doublestd"`.

If you only need one package, you can install it directly instead, e.g. `npm install @doublestd/fetch`.

## If Node.js adds it

doublestd fills gaps in Node.js. If Node.js ships an official API that does the same job as a
function in a subpath, that function may be deprecated and then removed from `doublestd` in a
later major version, with the changelog pointing to the built-in replacement.
