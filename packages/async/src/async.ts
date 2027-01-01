/**
 * Wraps a synchronous function so it returns a `Promise`, with the same parameters.
 * Useful for exporting an async twin of a `*Sync` function.
 *
 * - `fn` runs right away, synchronously, when the wrapper is called. Blocking work stays
 *   blocking: this doesn't move it off the event loop.
 * - What `fn` throws becomes a rejection, never a synchronous throw.
 * - A promise returned by `fn` is flattened, in the types too.
 * - `fn` is called without a `this`: pass `obj.method.bind(obj)` for a method.
 * - An overloaded `fn` keeps only its last signature.
 *
 * @example
 * const formatDate = toAsync(formatDateSync); // (date: Date) => Promise<string>
 * await formatDate(new Date());
 */
export function toAsync<A extends unknown[], R>(
  fn: (...args: A) => R,
): (...args: A) => Promise<Awaited<R>> {
  return (...args) => Promise.try(fn, ...args);
}
