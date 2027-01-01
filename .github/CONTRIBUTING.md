# Contributing to doublestd

Thanks for helping out! This guide covers how to set up the repository, what we expect in a pull
request, and how to add a new package.

## Ground rules

- Be kind. Assume good intent and keep discussions about the code.
- **Security issues are not public issues.** Report them privately through
  [GitHub security advisories](https://github.com/doublestd/nodejs/security/advisories/new).
- For anything bigger than a bug fix, such as a new package or an API change, open an issue first
  so we can agree on the approach before you spend time on it. New ideas go in a
  [Missing feature](https://github.com/doublestd/nodejs/issues/new?template=feature_request.yml)
  issue: doublestd adds what you'd expect Node.js to have, but it doesn't.

## Getting started

You need Node.js 24+ and [pnpm](https://pnpm.io). Use the version in `packageManager` in the root
`package.json`.

```sh
git clone https://github.com/<you>/nodejs.git
cd nodejs
pnpm install
pnpm build
```

## Before you open a pull request

Run the same checks CI runs:

```sh
pnpm fmt:check   # pnpm fmt to fix
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

- Add or update tests for behaviour you change. Tests live next to the code as `*.test.ts`.
- Tests must not depend on the network. Mock `fetch` and DNS instead.
- Keep pull requests focused. One topic per PR is much easier to review.

### Add a changeset

If your change affects a published package, add a changeset:

```sh
pnpm changeset
```

Pick the packages you changed and the bump type, and write a one-line summary for users. It ends
up in the changelog. Changes that don't touch a published package, such as CI or docs, don't need
one.

| Bump    | When                                                     |
| ------- | -------------------------------------------------------- |
| `patch` | Bug fixes and internal changes                           |
| `minor` | New features that don't break existing code              |
| `major` | Breaking changes to the public API or supported runtimes |

## Code style

- TypeScript in strict mode. oxfmt and oxlint enforce formatting and linting.
- Prefer clear names over comments. Comment the _why_ and anything non-obvious, and give exported
  functions a doc comment.
- Keep runtime dependencies to a minimum. Every one ends up in our users' `node_modules`.
- Treat anything from outside (URLs, response bodies, headers) as untrusted, and validate it.
- Every package ships ESM and CommonJS builds with type definitions. Don't use APIs that only work
  in one of them.

## Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org):

```text
feat(fetch): add a per-request timeout option
fix(fetch): reject redirects to IPv6 link-local addresses
docs: explain staged publishing
chore(deps): bump tsdown to 0.24.0
```

## Project layout

| Path                    | Purpose                                                     |
| ----------------------- | ----------------------------------------------------------- |
| `packages/doublestd/`   | Umbrella package that re-exports every package as a subpath |
| `packages/async/`       | `@doublestd/async`                                          |
| `packages/env/`         | `@doublestd/env`                                            |
| `packages/error/`       | `@doublestd/error`                                          |
| `packages/fetch/`       | `@doublestd/fetch`                                          |
| `packages/json/`        | `@doublestd/json`                                           |
| `packages/path/`        | `@doublestd/path`                                           |
| `packages/toml/`        | `@doublestd/toml`                                           |
| `packages/yaml/`        | `@doublestd/yaml`                                           |
| `tsconfig.base.json`    | Compiler options every package extends                      |
| `tsdown.config.base.ts` | Build options every package extends                         |
| `assets/`               | Logo (dark and light)                                       |
| `.changeset/`           | Pending changesets and the Changesets config                |
| `.github/`              | CI, release workflow and Dependabot                         |

## Adding a package

1. Create `packages/<name>/` with a `package.json` named `@doublestd/<name>`, `src/index.ts`, a
   `LICENSE` symlink to `../../LICENSE` (`ln -s ../../LICENSE LICENSE`), and a `tsconfig.json` and `tsdown.config.ts` copied from
   `packages/fetch/` (they extend `tsconfig.base.json` and `tsdown.config.base.ts` at the root). Copy the `exports`, `files`, `repository` and `scripts` fields from
   `packages/fetch/package.json`, and change `repository.directory`.
2. Re-export it from `doublestd`: add `src/<name>.ts` with `export * from "@doublestd/<name>";`,
   a `./<name>` entry in `exports`, and the package in
   `dependencies` as `workspace:*`.
3. Write a README for it, and add it to the tables in the root README and in
   `packages/doublestd/README.md`.
4. Add a changeset. CI can't publish a package that isn't on npm yet, so a maintainer stages its
   first version by hand and then sets up trusted publishing for it.
