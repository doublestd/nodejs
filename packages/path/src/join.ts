import { toAsync } from "@doublestd/async";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { PathTraversalError } from "./Error/PathTraversalError";

/**
 * `path.join` for untrusted segments (a file name from a request, an archive entry):
 * returns `path.join(base, ...segments)`, or a `PathTraversalError` if that leaves `base`
 * through `..`. Like `path.join`, a relative `base` gives a relative result, and an
 * absolute segment is appended instead of replacing `base` (`"/etc/passwd"` stays inside).
 * The check is lexical: it doesn't touch the file system, so a symlink inside `base`
 * that points out isn't detected.
 *
 * Differs from `safeResolveSync`, which resolves like `path.resolve` (absolute result, an
 * absolute segment starts over and so escapes), follows symlinks and needs `base` to exist.
 * Pick `safeResolveSync` when `base` can contain symlinks from untrusted sources.
 *
 * @example
 * const file = safeJoinSync("uploads", req.params.name); // "uploads/<name>"
 * if (file instanceof PathTraversalError) return res.status(400).end();
 */
export function safeJoinSync(base: string, ...segments: string[]): string | PathTraversalError {
  const nul = checkNul(segments);
  if (nul instanceof PathTraversalError) return nul;
  const joined = join(base, ...segments);
  return isInside(resolve(base), resolve(joined))
    ? joined
    : new PathTraversalError(`Path escapes ${base}: ${segments.join(", ")}`);
}

/**
 * The async twin of `safeJoinSync`, for code that awaits every path helper.
 * It does the same lexical check, so unlike `safeResolve` it doesn't detect symlinks that
 * point out of `base`.
 *
 * @example
 * const file = await safeJoin("uploads", req.params.name);
 * if (file instanceof PathTraversalError) return res.status(400).end();
 */
export const safeJoin = toAsync(safeJoinSync);

export function checkNul(segments: string[]): PathTraversalError | undefined {
  if (segments.some((segment) => segment.includes("\0"))) {
    return new PathTraversalError("Path segment contains a NUL byte");
  }
}

export function isInside(root: string, path: string): boolean {
  const rel = relative(root, path);
  // A different Windows drive makes `relative` return an absolute path.
  return rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
}
