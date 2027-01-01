# doublestd

## 0.4.0

### Minor Changes

- a9ef09a: Add `@doublestd/async` with `toAsync`, which turns a synchronous function into one that returns a `Promise`, keeping its parameter types and turning throws into rejections. `doublestd` exposes it as `doublestd/async` and the `async` namespace.
- 7e7d80e: Add `@doublestd/path`, with safe versions of `path.join` and `path.resolve` that return a `PathTraversalError` instead of a path that leaves the base directory. `safeJoin` / `safeJoinSync` return `path.join`'s result unchanged and check it without touching the file system; `safeResolve` / `safeResolveSync` resolve like `path.resolve` and also follow symlinks. `doublestd` exposes it as `doublestd/path` and the `path` namespace.
- b29156a: feat: add @doublestd/path and @doublestd/async and update documentation to include new package

### Patch Changes

- Updated dependencies [a9ef09a]
- Updated dependencies [7e7d80e]
  - @doublestd/async@0.1.0
  - @doublestd/path@0.1.0

## 0.3.0

### Minor Changes

- 00d107c: feat(doublestd): add a root export that holds each package as a namespace (`import { fetch, json } from "doublestd"`), so tools that load the package root, such as bundlephobia, can resolve it

## 0.2.0

### Minor Changes

- 42330a2: feat(yaml, toml): add parseYaml, parseYamlAll, parseToml and their file readers and Sync versions, which return errors as values and validate with an optional Standard Schema

### Patch Changes

- a827001: docs: update README to clarify safeFetch URL restrictions and ProtocolError handling
- c67d867: docs: add deprecation notice for functions if Node.js adds official APIs
- Updated dependencies [46ca15c]
- Updated dependencies [a827001]
- Updated dependencies [c67d867]
- Updated dependencies [42330a2]
  - @doublestd/fetch@0.2.0
  - @doublestd/env@0.1.1
  - @doublestd/error@0.1.1
  - @doublestd/json@0.1.1
  - @doublestd/toml@0.1.0
  - @doublestd/yaml@0.1.0

## 0.1.0

### Minor Changes

- daf1286: feat(env): add parseEnv, loadEnv and their OrThrow versions to validate process.env and .env files with a Standard Schema
- 85014c6: feat(error): add attempt and toError to turn thrown values into returned errors
- 2797af6: feat(json): add JSON, JSONC and JSONL parsers with optional Standard Schema validation and a type argument for unchecked results
- 2beea4c: feat: restructure package.json for fetch module and add fetch.ts

### Patch Changes

- 87694b8: chore: add license, homepage, bugs, keywords, sideEffects and publishConfig to package.json
- 57cca73: chore: include the LICENSE file in every package
- Updated dependencies [daf1286]
- Updated dependencies [87694b8]
- Updated dependencies [b1d09d9]
- Updated dependencies [85014c6]
- Updated dependencies [57cca73]
- Updated dependencies [2797af6]
- Updated dependencies [b74a3d5]
- Updated dependencies [57cca73]
- Updated dependencies [2902bda]
  - @doublestd/env@0.1.0
  - @doublestd/fetch@0.1.0
  - @doublestd/json@0.1.0
  - @doublestd/error@0.1.0
