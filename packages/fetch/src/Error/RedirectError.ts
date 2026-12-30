/**
 * Returned by `safeFetch` when a redirect chain exceeds
 * `DEFAULT_MAX_REDIRECT` (10) hops.
 *
 * @example
 * if (res instanceof RedirectError) return;
 */
export class RedirectError extends Error {}
