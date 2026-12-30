# doublestd

Every doublestd package in one install. Each package is available as a subpath.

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

## Subpaths

| Subpath           | Package                                                                            | Description                                                                           |
| ----------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `doublestd/fetch` | [`@doublestd/fetch`](https://github.com/doublestd/nodejs/tree/main/packages/fetch) | SSRF-safe `fetch` wrapper with optional Standard Schema validation of JSON responses. |

There is no root export: `import ... from "doublestd"` doesn't work. Import from a subpath.

If you only need one package, you can install it directly instead, e.g. `npm install @doublestd/fetch`.
