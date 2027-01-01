import { realpathSync } from "node:fs";
import { realpath } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { PathTraversalError } from "./Error/PathTraversalError";
import { checkNul, isInside } from "./join";

/**
 * `path.resolve` for untrusted segments, plus symlinks: resolves `segments` against `base`
 * as `path.resolve` does, follows symlinks and returns the real absolute path, or a
 * `PathTraversalError` if it leaves `base` through `..`, an absolute segment (which, as in
 * `path.resolve`, starts over from the root), another drive or a symlink.
 * A relative `base` is resolved against `process.cwd()`.
 * The path itself doesn't have to exist, so it works for files about to be written.
 * Other file system failures (`base` missing, `EACCES`, `ELOOP`) are returned as their `Error`.
 *
 * Differs from `safeJoin`, which returns `path.join`'s result (relative if `base` is, an
 * absolute segment appended inside `base`), never touches the file system and so doesn't
 * detect symlinks. Open the path this returns, not the original input.
 *
 * @example
 * const file = await safeResolve("/srv/uploads", req.params.name);
 * if (file instanceof Error) return res.status(400).end();
 * await readFile(file);
 */
export async function safeResolve(base: string, ...segments: string[]): Promise<string | Error> {
  const joined = lexicalResolve(base, segments);
  if (joined instanceof Error) return joined;
  try {
    const root = await realpath(base);
    let existing = joined;
    const missing: string[] = [];
    for (;;) {
      try {
        return checkReal(root, join(await realpath(existing), ...missing), segments);
      } catch (error) {
        if (!isNotFound(error) || dirname(existing) === existing) throw error;
        missing.unshift(basename(existing));
        existing = dirname(existing);
      }
    }
  } catch (error) {
    return error as Error;
  }
}

/**
 * The synchronous twin of `safeResolve`: the same checks, blocking while it reads the
 * file system. See `safeResolve` for how it differs from `safeJoinSync`.
 *
 * @example
 * const file = safeResolveSync("/srv/uploads", name);
 * if (file instanceof Error) return;
 */
export function safeResolveSync(base: string, ...segments: string[]): string | Error {
  const joined = lexicalResolve(base, segments);
  if (joined instanceof Error) return joined;
  try {
    // `.native` is libuv's realpath, like `fs/promises`, so both twins resolve alike; it's also faster.
    const root = realpathSync.native(base);
    let existing = joined;
    const missing: string[] = [];
    for (;;) {
      try {
        return checkReal(root, join(realpathSync.native(existing), ...missing), segments);
      } catch (error) {
        if (!isNotFound(error) || dirname(existing) === existing) throw error;
        missing.unshift(basename(existing));
        existing = dirname(existing);
      }
    }
  } catch (error) {
    return error as Error;
  }
}

function checkReal(root: string, real: string, segments: string[]): string | PathTraversalError {
  return isInside(root, real)
    ? real
    : new PathTraversalError(`Path escapes ${root} through a symlink: ${segments.join(", ")}`);
}

function isNotFound(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | undefined)?.code === "ENOENT";
}

function lexicalResolve(base: string, segments: string[]): string | PathTraversalError {
  const nul = checkNul(segments);
  if (nul instanceof PathTraversalError) return nul;
  const root = resolve(base);
  const resolved = resolve(root, ...segments);
  return isInside(root, resolved)
    ? resolved
    : new PathTraversalError(`Path escapes ${root}: ${segments.join(", ")}`);
}
