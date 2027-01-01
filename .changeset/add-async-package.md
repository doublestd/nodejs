---
"@doublestd/async": minor
doublestd: minor
---

Add `@doublestd/async` with `toAsync`, which turns a synchronous function into one that returns a `Promise`, and `toSync`, which runs an async function in a worker thread and blocks until it settles. Both keep the parameter types. `doublestd` exposes it as `doublestd/async` and the `async` namespace.
