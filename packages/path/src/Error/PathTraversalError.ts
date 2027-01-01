/**
 * Returned by `safeJoin`, `safeResolve` and their `*Sync` twins when the joined path would
 * land outside the base directory (`..`, an absolute segment, another drive, a symlink for
 * `safeResolve`) or a segment contains a NUL byte.
 *
 * @example
 * if (path instanceof PathTraversalError) return;
 */
export class PathTraversalError extends Error {}
