---
name: changeset
description: Add a changeset to the doublestd monorepo for a change to a published package. Use when a change touches packages/*, before a pull request, or when the user asks for a changeset or a release note.
---

# Changeset

`pnpm changeset` is interactive, so write the file directly.

## When one is needed

- Needed: any change under `packages/*` that ships to users (code, types, `package.json`
  dependencies or `exports`, the README shown on npm).
- Not needed: tests only, CI, repository docs, tooling config.

## The file

Create `.changeset/<three-random-words>.md`, e.g. `.changeset/brave-owls-sing.md`. Pick words
that don't collide with an existing file.

```md
---
"@doublestd/fetch": minor
---

feat(fetch): add a per-request timeout option
```

- Frontmatter: one line per changed package, `"<package name>": patch | minor | major`. Quote
  scoped names.
- Summary: one line in English, in Conventional Commits form (`feat(fetch): …`, `fix(fetch): …`).
  It goes into the package's CHANGELOG, so write it for users: what changed, not how.
- Don't list `doublestd` for a change to a sub-package. `updateInternalDependencies` bumps it.
  List it only when `packages/doublestd` itself changes (a new subpath, its README).

## Picking the bump

| Bump    | When                                                     |
| ------- | -------------------------------------------------------- |
| `patch` | Bug fixes and internal changes                           |
| `minor` | New features that don't break existing code              |
| `major` | Breaking changes to the public API or supported runtimes |

While a package is on `0.x`, still pick by the table. Changesets handles the `0.x` semantics.

Then run `pnpm fmt` so the file matches the formatter.
