<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/icon-light.svg" />
  <img src="assets/icon-dark.svg" alt="doublestd logo" width="112" height="112" />
</picture>

# doublestd

**Small, safe building blocks for TypeScript.**

A monorepo of focused libraries. Install the one you need, or all of them through `doublestd`.

[![CI](https://github.com/doublestd/nodejs/actions/workflows/ci.yml/badge.svg)](https://github.com/doublestd/nodejs/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/doublestd?logo=npm&color=4F7CFF)](https://www.npmjs.com/package/doublestd)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![ESM & CJS](https://img.shields.io/badge/ESM%20%26%20CJS-supported-101828)
[![License: MIT](https://img.shields.io/badge/License-MIT-101828)](LICENSE)

[Packages](#-packages) ·
[Quick start](#-quick-start) ·
[Development](#-development) ·
[Releasing](#-releasing) ·
[Contributing](.github/CONTRIBUTING.md)

</div>

---

## 📦 Packages

| Package                              | npm                                                                                                                  | Description                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [`doublestd`](packages/doublestd)    | [![npm](https://img.shields.io/npm/v/doublestd?color=4F7CFF)](https://www.npmjs.com/package/doublestd)               | Every doublestd package in one install, e.g. `doublestd/fetch`.                       |
| [`@doublestd/fetch`](packages/fetch) | [![npm](https://img.shields.io/npm/v/@doublestd/fetch?color=4F7CFF)](https://www.npmjs.com/package/@doublestd/fetch) | SSRF-safe `fetch` wrapper with optional Standard Schema validation of JSON responses. |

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
| `pnpm lint`      | oxlint                                  |
| `pnpm fmt`       | oxfmt (`fmt:check` to verify)           |
| `pnpm changeset` | Record a change for the next release    |

### Project structure

```text
packages/doublestd/   Umbrella package: re-exports every package as a subpath
packages/fetch/       @doublestd/fetch
assets/               Logo (dark and light)
.changeset/           Pending changesets and config
.github/              CI, release workflow and Dependabot
```

### Adding a package

1. Create `packages/<name>/` with its own `package.json`, `tsconfig.json` and `src/index.ts`.
2. Re-export it from `doublestd`: add `src/<name>.ts`, a `./<name>` entry in `exports` and the file
   to the build script.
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
