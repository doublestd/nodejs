---
name: check
description: Run every check CI runs on the doublestd monorepo (format, lint, typecheck, build, test) and fix what fails. Use before calling a change done, or when the user asks to verify or check the repo.
---

# Check

Run the same checks as `.github/workflows/ci.yml`, in this order, from the repository root:

```sh
pnpm fmt:check
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

1. If `pnpm fmt:check` fails, run `pnpm fmt` and check again. Formatting is never a judgment
   call: let oxfmt decide.
2. For lint, typecheck and test failures, fix the cause in the source. Don't disable a lint rule,
   add `@ts-expect-error`, cast to `any`, or skip or loosen a test to make a check pass. If the
   fix isn't clear, stop and explain the failure instead.
3. `pnpm typecheck` builds dependencies first through Turbo, so a type error in `doublestd`
   about a missing `@doublestd/*` module usually means that package's build failed. Fix that one.
4. After any fix, run the whole sequence again from the top.

Report which checks ran and whether each passed. If you changed files to fix something, say what
and why.
