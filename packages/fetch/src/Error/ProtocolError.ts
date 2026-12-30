/**
 * Returned by `safeFetch` when the URL it was given isn't `http:` or `https:`.
 * Node's own `fetch` also reads `data:` and `blob:` URLs, but `safeFetch` refuses them:
 * a `data:` URL lets the caller's input forge the whole response, and a `blob:` URL
 * reads a `Blob` held in this process's memory.
 *
 * @example
 * if (res instanceof ProtocolError) return;
 */
export class ProtocolError extends Error {}
