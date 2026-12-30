/**
 * Returned by `safeFetch` when the response body exceeds the allowed size
 * limit (`MAX_BYTES`, 1 MiB).
 *
 * @example
 * if (res instanceof BodySizeError) return;
 */
export class BodySizeError extends Error {}
