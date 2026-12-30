/**
 * Returned by `safeFetch` when a target URL (or a
 * redirect hop) resolves to a private/local IP address — this is the SSRF
 * guard blocking requests into the internal network.
 *
 * @example
 * if (res instanceof LocalAddressError) return;
 */
export class LocalAddressError extends Error {}
