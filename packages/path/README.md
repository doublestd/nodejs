# @doublestd/path

`path.join(uploads, name)` with a `name` a user sent you can point anywhere: a few `..` segments
climb out of `uploads`, or a symlink leads out. Node.js has no built-in way to join a path and
stay inside a directory. `@doublestd/path` adds safe versions of `path.join` and `path.resolve`,
each with an async and a sync twin, that return the path or an error as a value:

- `safeJoin` / `safeJoinSync`: `path.join` that can't leave `base`.
- `safeResolve` / `safeResolveSync`: `path.resolve` that can't leave `base`, not even through a
  symlink.

## `safeJoin` or `safeResolve`

Both are safe against `..`; they differ in what else they check and what they give back.

|                                       | `safeJoin` / `safeJoinSync`                           | `safeResolve` / `safeResolveSync`                                                |
| ------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------- |
| Works like                            | `path.join`                                           | `path.resolve`, then `fs.realpath`                                               |
| Result                                | `path.join`'s, unchanged: relative if `base` is       | Always absolute, with symlinks resolved                                          |
| Joining `"/etc/passwd"` onto `"/srv"` | `"/srv/etc/passwd"`: appended, inside `base`          | `PathTraversalError`: starts over at `/etc/passwd`, outside `base`               |
| `..` leaving `base`                   | `PathTraversalError`                                  | `PathTraversalError`                                                             |
| A symlink in `base` pointing out      | Not detected: the path is returned and followed later | `PathTraversalError`                                                             |
| Does `base` have to exist?            | No                                                    | Yes                                                                              |
| File system access                    | None                                                  | `realpath` on `base` and the joined path                                         |
| Errors returned                       | `PathTraversalError` only                             | `PathTraversalError`, or the `fs` error (`ENOENT` for `base`, `EACCES`, `ELOOP`) |
| Cost                                  | Microseconds: string work only                        | Two or more `realpath` calls, about 0.1 ms each on a local disk                  |

Use `safeResolve` whenever `base` is a real directory that untrusted code or users could put a
symlink in, and open the path it returns. Use `safeJoin` when `base` can't contain such symlinks,
doesn't exist yet (extracting into a new folder), isn't on this machine (archive entries, remote
paths), or when you want `path.join`'s relative result.

## Install

```sh
npm install @doublestd/path
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { PathTraversalError, safeJoin, safeResolve } from "@doublestd/path";

const file = await safeResolve("/srv/uploads", req.params.name);
if (file instanceof Error) return res.status(400).end();
await readFile(file); // always inside the real /srv/uploads

const entry = await safeJoin("out", archiveEntry.name); // "out/<name>"
if (entry instanceof PathTraversalError) throw entry;
```

## API

### `safeJoin(base, ...segments)` and `safeJoinSync(base, ...segments)`

Returns `path.join(base, ...segments)`, unchanged, or a `PathTraversalError` when:

- the result is outside `base` (`..`, `dir/../../x`, a sibling such as `../uploads-old`),
- a segment contains a NUL byte,
- on Windows, a segment starts with a drive letter (`Z:\x`).

Everything else is `path.join`'s behaviour:

| Call                                      | Result                                              |
| ----------------------------------------- | --------------------------------------------------- |
| `safeJoinSync("uploads", "dir/a.txt")`    | `"uploads/dir/a.txt"`                               |
| `safeJoinSync("uploads", "dir/../a.txt")` | `"uploads/a.txt"`                                   |
| `safeJoinSync("/srv", "/etc/passwd")`     | `"/srv/etc/passwd"` (appended, as `path.join` does) |
| `safeJoinSync("uploads", "")`             | `"uploads"`                                         |
| `safeJoinSync("uploads", "../x")`         | `PathTraversalError`                                |

A relative `base` gives a relative result, resolved by whatever opens it against the
`process.cwd()` of that moment.

The check is lexical: it doesn't touch the file system, so `base` doesn't have to exist, and a
symlink inside `base` that points out of it is followed by whatever opens the path.

`safeJoin` is `safeJoinSync` wrapped with
[`toAsync`](https://github.com/doublestd/nodejs/tree/main/packages/async) from `@doublestd/async`:
the same check, returned as a `Promise`.

### `safeResolve(base, ...segments)` and `safeResolveSync(base, ...segments)`

Resolves `segments` against `base` as `path.resolve(base, ...segments)` does, follows symlinks and
returns the real absolute path. Returns a `PathTraversalError` when:

- the result is outside `base` (`..`, a sibling such as `../uploads-old`),
- a segment is absolute or names another drive on Windows: as in `path.resolve`, it starts over
  from that root, which leaves `base`,
- a symlink inside `base` leads out of the real `base`,
- a segment contains a NUL byte.

A relative `base` is resolved against `process.cwd()` at call time, so the result is always
absolute.

`base` must exist, but the joined path doesn't have to: the deepest existing part is resolved and
the rest appended, so it works for a file you're about to write. Other file system failures (`base`
missing, `EACCES`, `ELOOP`) are returned as their `Error`, so check `instanceof PathTraversalError`
if you need to tell them apart.

`safeResolve` reads the file system with `fs/promises`; `safeResolveSync` blocks while it does.

The check happens before you open the file. If someone else can create symlinks in `base` between
the check and the open, the check can be raced; keep untrusted writers out of `base`.

## If Node.js adds it

doublestd fills gaps in Node.js. If Node.js ships an official API that does the same job as a
function in this package, that function may be deprecated and then removed from `@doublestd/path` in a
later major version, with the changelog pointing to the built-in replacement.
