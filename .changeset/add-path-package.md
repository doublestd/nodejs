---
"@doublestd/path": minor
doublestd: minor
---

Add `@doublestd/path`, with safe versions of `path.join` and `path.resolve` that return a `PathTraversalError` instead of a path that leaves the base directory. `safeJoin` / `safeJoinSync` return `path.join`'s result unchanged and check it without touching the file system; `safeResolve` / `safeResolveSync` resolve like `path.resolve` and also follow symlinks. `doublestd` exposes it as `doublestd/path` and the `path` namespace.
