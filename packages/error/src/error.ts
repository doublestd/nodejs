import { inspect } from "node:util";

function describe(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return `Non-error value thrown: ${inspect(value, { depth: 2, breakLength: Infinity })}`;
  } catch {
    // inspect can throw on a hostile Proxy; toError itself must never throw.
    return "Non-error value thrown";
  }
}

/**
 * Turns any caught value into an `Error`. An `Error` (including one from another realm,
 * such as `vm` or a worker) is returned as is; anything else is wrapped in a new
 * `Error` whose `cause` is the original value.
 *
 * @example
 * try {
 *   await run();
 * } catch (e) {
 *   const error = toError(e); // Error, whatever was thrown
 *   logger.error(error.message, { cause: error.cause });
 * }
 */
export function toError(value: unknown): Error {
  if (Error.isError(value)) return value;
  return new Error(describe(value), { cause: value });
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    (typeof value === "object" || typeof value === "function") &&
    value !== null &&
    typeof (value as PromiseLike<unknown>).then === "function"
  );
}

/**
 * Runs a function, or awaits a promise, and returns what it throws or rejects with as
 * an `Error` value instead of throwing. Synchronous functions return synchronously;
 * functions that return a promise, and promises, resolve to the value or the `Error`.
 * Non-`Error` throws are converted with {@link toError}.
 *
 * A non-async function that throws before returning its promise gives the `Error`
 * synchronously, so `await` the result rather than chaining `.then`.
 *
 * Check the result with `instanceof Error`. If the value itself can be an `Error`,
 * this can't tell the two apart; use try/catch there.
 *
 * @example
 * const data = attempt(() => JSON.parse(text)); // any | Error
 * if (data instanceof Error) return;
 *
 * const res = await attempt(fetch(url)); // Response | Error
 * if (res instanceof Error) return;
 */
export function attempt<T>(fn: () => PromiseLike<T>): Promise<T | Error>;
export function attempt<T>(promise: PromiseLike<T>): Promise<T | Error>;
export function attempt<T>(fn: () => T): T | Error;
export function attempt(input: (() => unknown) | PromiseLike<unknown>): unknown {
  if (typeof input !== "function") return Promise.resolve(input).then(undefined, toError);
  let result: unknown;
  try {
    result = input();
  } catch (error) {
    return toError(error);
  }
  return isPromiseLike(result) ? Promise.resolve(result).then(undefined, toError) : result;
}
