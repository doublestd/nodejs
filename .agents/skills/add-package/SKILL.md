---
name: add-package
description: Create a new @doublestd/<name> package in the doublestd monorepo and wire it into the doublestd umbrella package, READMEs and changesets. Use when the user asks to add, create or scaffold a new package or library.
---

# Add a package

Ask for the package name (`<name>`, lowercase, used as `@doublestd/<name>` and
`doublestd/<name>`) and a one-line description if the user didn't give them.
`packages/fetch` is the reference package: copy its setup rather than inventing a new one.

## 1. Create `packages/<name>/`

- `package.json`: copy `packages/fetch/package.json`, then
  - set `name` to `@doublestd/<name>` and `version` to `0.0.0`,
  - set `repository.directory` to `packages/<name>`,
  - set `homepage` to `.../tree/main/packages/<name>#readme` and `keywords` for the package,
  - keep `sideEffects: false` only if no module runs code on import,
  - drop `dependencies` and the devDependencies the new package doesn't use (keep `tsdown`,
    `vitest` if it has tests, `@types/node` if it uses Node APIs).
    Keep `type`, `files`, `exports`, `scripts`, `engines`, `license`, `bugs` and
    `publishConfig` as they are.
    Dependencies stay `"catalog:"`; a new one goes into the `catalog` in `pnpm-workspace.yaml`
    first.
- `tsconfig.json` and `tsdown.config.ts`: copy them from `packages/fetch/`. They extend the root
  `tsconfig.base.json` and `tsdown.config.base.ts`; drop `"types": ["node"]` if neither the code nor
  its tests use Node APIs. Put options every package needs in the base files instead.
- `LICENSE`: a relative symlink to the root one, not a copy: `ln -s ../../LICENSE LICENSE` (on
  Windows, `New-Item -ItemType SymbolicLink -Path LICENSE -Target ..\..\LICENSE`).
- `src/index.ts`: the public exports.
- `src/*.test.ts`: tests next to the code. No network: mock `fetch` and DNS.
- `README.md`: in English, following `packages/fetch/README.md` (what it is, install, usage,
  API). Links must be absolute GitHub URLs, since npm shows this file too.

Then run `pnpm install` from the root.

## 2. Re-export it from `doublestd`

In `packages/doublestd`:

- `src/<name>.ts`: `export * from "@doublestd/<name>";`
- `src/index.ts`: add `export * as <name> from "@doublestd/<name>";`, in alphabetical order
- `package.json`:
  - add `"@doublestd/<name>": "workspace:*"` to `dependencies`,
  - add a `./<name>` entry to `exports`, shaped like `./fetch` (`import` → `dist/<name>.mjs` and
    `.d.mts`, `require` → `dist/<name>.cjs` and `.d.cts`).
    Its `tsdown.config.ts` already builds every `src/*.ts`, so the build needs no change.
- `README.md`: add a row to the Subpaths table.

## 3. Update the root docs

- `README.md`: add a row to the Packages table, with the npm badge like the others.
- `.github/CONTRIBUTING.md`: add the package to the Project layout table.

## 4. Changeset and checks

- Add a changeset (the `changeset` skill) with `"@doublestd/<name>": minor` and
  `doublestd: minor`.
- Run the `check` skill.

## 5. Tell the user what's left

CI can't publish a package that isn't on npm yet. The user has to stage its first version by hand
(`npm stage publish` in `packages/<name>`), approve it with 2FA, and then add a trusted publisher
for it on npmjs.com (`doublestd/nodejs`, workflow `release.yml`, stage publish only). Don't run these yourself.
