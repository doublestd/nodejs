<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/icon-light.svg" />
  <img src="assets/icon-dark.svg" alt="doublestd logo" width="112" height="112" />
</picture>

# doublestd

**The features you'd expect Node.js to have, but it doesn't.**

Node.js ships `fetch`, but not a `fetch` you can safely point at a URL a user typed.
doublestd fills gaps like that with small, typed packages that feel like part of the standard
library. Install the one you need, or all of them through `doublestd`.

[![CI](https://github.com/doublestd/nodejs/actions/workflows/ci.yml/badge.svg)](https://github.com/doublestd/nodejs/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/doublestd?logo=npm&color=4F7CFF)](https://www.npmjs.com/package/doublestd)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![ESM & CJS](https://img.shields.io/badge/ESM%20%26%20CJS-supported-101828)
[![License: MIT](https://img.shields.io/badge/License-MIT-101828)](LICENSE)

[Why](#-why-doublestd) ·
[Packages](#-packages) ·
[Quick start](#-quick-start) ·
[Development](#-development) ·
[Releasing](#-releasing) ·
[Contributing](.github/CONTRIBUTING.md)

</div>

---

## 💡 Why doublestd

Some things look like they should be one built-in call away, and aren't. You end up copying the
same fragile helper between projects, or skipping the hard part.

| You'd expect Node.js to have                      | What it actually gives you                                      | doublestd                                                            |
| ------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------- |
| A `fetch` that's safe for untrusted URLs          | `fetch`, which happily requests `169.254.169.254`               | `safeFetch` in `doublestd/fetch`                                     |
| A parser for JSONC and JSONL                      | `JSON.parse`, which throws on comments and reads only one value | `parseJsonc` and `parseJsonl` in `doublestd/json`                    |
| A YAML and TOML parser                            | Nothing                                                         | `parseYaml` and `parseToml` in `doublestd/yaml` and `doublestd/toml` |
| A `path.join` that stays inside a directory       | `path.join`, which follows `../../etc/passwd` anywhere          | `safeJoin` and `safeResolve` in `doublestd/path`                     |
| A typed, validated `process.env`                  | `Record<string, string \| undefined>`                           | `parseEnv` in `doublestd/env`                                        |
| Errors as values, and a real `Error` from `catch` | `try`/`catch`, where `e` is `unknown`                           | `attempt` and `toError` in `doublestd/error`                         |

Every package follows the same rules:

- **Feels built in.** Standard types in and out (`RequestInit`, `Response`), no new concepts to
  learn.
- **Safe by default.** The secure behaviour is the default one, not an option you have to know
  about.
- **Errors as values.** Expected failures are returned, typed, instead of thrown.
- **Small.** Few or no runtime dependencies, ESM and CommonJS, full type definitions.
- **Gone when Node.js catches up.** If Node.js ships an official API that does the same job, the
  doublestd version may be deprecated and then removed in a later major version, with the
  changelog pointing to the built-in replacement.

Missing something Node.js should have? [Suggest it](https://github.com/doublestd/nodejs/issues/new?template=feature_request.yml).

## 📦 Packages

| Package                              | npm                                                                                                                  | Description                                                                                                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| [`doublestd`](packages/doublestd)    | [![npm](https://img.shields.io/npm/v/doublestd?color=4F7CFF)](https://www.npmjs.com/package/doublestd)               | Every doublestd package in one install, e.g. `doublestd/fetch`.                                                                               |
| [`@doublestd/fetch`](packages/fetch) | [![npm](https://img.shields.io/npm/v/@doublestd/fetch?color=4F7CFF)](https://www.npmjs.com/package/@doublestd/fetch) | `fetch` that's safe to call with untrusted URLs: SSRF guard, redirect checks, size limits and JSON validation.                                |
| [`@doublestd/async`](packages/async) | [![npm](https://img.shields.io/npm/v/@doublestd/async?color=4F7CFF)](https://www.npmjs.com/package/@doublestd/async) | Turn a synchronous function into one that returns a Promise, with its parameter types kept.                                                   |
| [`@doublestd/env`](packages/env)     | [![npm](https://img.shields.io/npm/v/@doublestd/env?color=4F7CFF)](https://www.npmjs.com/package/@doublestd/env)     | Validate process.env with any Standard Schema library and get typed config back, with errors as values.                                       |
| [`@doublestd/error`](packages/error) | [![npm](https://img.shields.io/npm/v/@doublestd/error?color=4F7CFF)](https://www.npmjs.com/package/@doublestd/error) | Turn thrown values into returned errors: attempt() for sync and async code, and toError() for unknown catch values.                           |
| [`@doublestd/json`](packages/json)   | [![npm](https://img.shields.io/npm/v/@doublestd/json?color=4F7CFF)](https://www.npmjs.com/package/@doublestd/json)   | JSON, JSONC and JSONL parsers, file readers and a JSONL stream reader that return errors as values, with optional Standard Schema validation. |
| [`@doublestd/path`](packages/path)   | [![npm](https://img.shields.io/npm/v/@doublestd/path?color=4F7CFF)](https://www.npmjs.com/package/@doublestd/path)   | Join untrusted path segments onto a base directory without escaping it, through `..` or symlinks, with errors as values.                      |
| [`@doublestd/toml`](packages/toml)   | [![npm](https://img.shields.io/npm/v/@doublestd/toml?color=4F7CFF)](https://www.npmjs.com/package/@doublestd/toml)   | TOML parser and file reader that returns errors as values, with optional Standard Schema validation.                                          |
| [`@doublestd/yaml`](packages/yaml)   | [![npm](https://img.shields.io/npm/v/@doublestd/yaml?color=4F7CFF)](https://www.npmjs.com/package/@doublestd/yaml)   | YAML parser and file reader, including multi-document streams, that returns errors as values, with optional Standard Schema validation.       |

## 🚀 Quick start

```sh
npm install doublestd
```

```ts
import { safeFetch, safeUrl } from "doublestd/fetch";

const res = await safeFetch(safeUrl`https://example.com/users/${userId}`);
if (res instanceof Error) return;

const text = await res.text();
```

`safeFetch` only fetches `http:` and `https:` URLs. Node's `fetch` also reads `data:` and `blob:`
URLs; `safeFetch` returns a `ProtocolError` for them, and for any other scheme, before any DNS
lookup. See [URL schemes](https://github.com/doublestd/nodejs/tree/main/packages/fetch#url-schemes-only-http-and-https).

Each package's README has the full API.

## 🛠 Development

**Requirements:** Node.js 24+ and [pnpm](https://pnpm.io) (the version in `packageManager`).

```sh
git clone https://github.com/doublestd/nodejs.git
cd nodejs
pnpm install
pnpm build
```

| Script           | What it does                            |
| ---------------- | --------------------------------------- |
| `pnpm build`     | Build every package (tsdown, ESM + CJS) |
| `pnpm typecheck` | Typecheck every package                 |
| `pnpm test`      | Unit tests (Vitest)                     |
| `pnpm bench`     | Benchmarks (Vitest, not run in CI)      |
| `pnpm lint`      | oxlint                                  |
| `pnpm fmt`       | oxfmt (`fmt:check` to verify)           |
| `pnpm changeset` | Record a change for the next release    |

### Project structure

```text
packages/doublestd/   Umbrella package: re-exports every package as a subpath
packages/async/       @doublestd/async
packages/env/         @doublestd/env
packages/error/       @doublestd/error
packages/fetch/       @doublestd/fetch
packages/json/        @doublestd/json
packages/path/        @doublestd/path
packages/toml/        @doublestd/toml
packages/yaml/        @doublestd/yaml
tsconfig.base.json    Compiler options every package extends
tsdown.config.base.ts Build options every package extends
assets/               Logo (dark and light)
.changeset/           Pending changesets and config
.github/              CI, release workflow and Dependabot
```

### Adding a package

1. Create `packages/<name>/` with its own `package.json`, `src/index.ts`, a `LICENSE` symlink to `../../LICENSE`, and
   a `tsconfig.json` and `tsdown.config.ts` that extend the root base files.
2. Re-export it from `doublestd`: add `src/<name>.ts` and a `./<name>` entry in `exports`.
3. Add it to the tables in this README and in `packages/doublestd/README.md`.

## 🚢 Releasing

Releases are driven by [Changesets](https://github.com/changesets/changesets) and npm
[staged publishing](https://docs.npmjs.com/staged-publishing/).

1. Add a changeset to your pull request with `pnpm changeset`.
2. After it is merged, the release workflow opens a **Version Packages** pull request.
3. Merging that pull request stages the new versions on npm through trusted publishing (OIDC).
4. A maintainer approves them on npmjs.com with 2FA, and they go live.

### Stack

[pnpm](https://pnpm.io) · [Turborepo](https://turborepo.com) · [tsdown](https://tsdown.dev) ·
[Vitest](https://vitest.dev) · [oxlint & oxfmt](https://oxc.rs) ·
[Changesets](https://github.com/changesets/changesets)

## 🤝 Contributing

Issues and pull requests are welcome. Please read the
[contributing guide](.github/CONTRIBUTING.md) first.

## 📄 License

[MIT](LICENSE)
