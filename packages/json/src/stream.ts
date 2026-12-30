import { createReadStream, type PathLike } from "node:fs";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import { JsonParseError } from "./Error/JsonParseError";
import { ValidationError } from "./Error/ValidationError";
import { parseOrError } from "./input";

type Source = AsyncIterable<string | Uint8Array>;
type Output<S extends StandardSchemaV1> = StandardSchemaV1.InferOutput<S>;

const SKIP = Symbol("skip");
const BLANK = /^\s*$/;

function toItem(result: StandardSchemaV1.Result<unknown>, lineNumber: number): unknown {
  return result.issues ? new ValidationError(result.issues, lineNumber) : result.value;
}

function parseLine(
  line: string,
  lineNumber: number,
  schema: StandardSchemaV1 | undefined,
): unknown {
  if (lineNumber === 1 && line.startsWith("﻿")) line = line.slice(1);
  if (BLANK.test(line)) return SKIP;
  const value = parseOrError(line, lineNumber);
  if (value instanceof JsonParseError || !schema) return value;
  const result = schema["~standard"].validate(value);
  // Most schemas validate synchronously; only wait when this one didn't.
  return result instanceof Promise
    ? result.then((settled) => toItem(settled, lineNumber))
    : toItem(result, lineNumber);
}

function settle(batch: unknown[], hasPromise: boolean): unknown[] | Promise<unknown[]> {
  return hasPromise ? Promise.all(batch) : batch;
}

// Yields one array per source chunk: every complete line in it. A nested generator per line
// cost about as much as JSON.parse itself, so lines are parsed in a plain loop.
async function* iterateBatches(
  // A factory, so a file isn't opened until the first read.
  open: () => Source,
  schema: StandardSchemaV1 | undefined,
  yieldSourceErrors: boolean,
): AsyncGenerator<unknown[]> {
  // Decodes multi-byte characters split across chunks, and drops a leading BOM in bytes.
  const decoder = new TextDecoder();
  const iterator = open()[Symbol.asyncIterator]();
  let finished = false;
  let pending = "";
  let lineNumber = 0;
  try {
    while (true) {
      let next: IteratorResult<string | Uint8Array>;
      // Only the source read is guarded, so an error thrown into the loop isn't mistaken for it.
      try {
        next = await iterator.next();
      } catch (error) {
        finished = true;
        if (!yieldSourceErrors) throw error;
        yield [error];
        return;
      }
      if (next.done) {
        finished = true;
        break;
      }
      // ponytail: no cap on line length; a stream with no newline is buffered whole.
      const chunk = next.value;
      pending += typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true });
      const batch: unknown[] = [];
      let hasPromise = false;
      let start = 0;
      let newline: number;
      while ((newline = pending.indexOf("\n", start)) !== -1) {
        const item = parseLine(pending.slice(start, newline), ++lineNumber, schema);
        start = newline + 1;
        if (item === SKIP) continue;
        batch.push(item);
        hasPromise ||= item instanceof Promise;
      }
      pending = pending.slice(start);
      if (batch.length > 0) yield settle(batch, hasPromise);
    }
  } finally {
    // The consumer broke out early: close the source (for a file, its descriptor).
    if (!finished) await iterator.return?.();
  }
  pending += decoder.decode();
  const item = pending === "" ? SKIP : parseLine(pending, ++lineNumber, schema);
  if (item !== SKIP) yield settle([item], item instanceof Promise);
}

async function* iterate(
  open: () => Source,
  schema: StandardSchemaV1 | undefined,
  yieldSourceErrors: boolean,
): AsyncGenerator<unknown> {
  for await (const batch of iterateBatches(open, schema, yieldSourceErrors)) {
    for (const item of batch) yield item;
  }
}

/**
 * Parses JSONL line by line from a stream, without holding the whole input in
 * memory. Takes anything async-iterable that yields strings or bytes: a Node
 * `Readable` such as `fs.createReadStream`, a web `ReadableStream`, `process.stdin`.
 * For a file, {@link streamJsonlFile} opens it for you and returns read errors as values.
 *
 * Yields each record. A line that isn't JSON yields a {@link JsonParseError}, and with
 * a schema a record that fails validation yields a {@link ValidationError}; both carry
 * `line`, and the stream goes on so you can skip bad lines or `break`.
 * Blank lines and a leading BOM are skipped. An error from the source itself is
 * thrown, as with any `for await`. With an async schema, the records of one source
 * chunk are validated concurrently and yielded in order.
 *
 * @example
 * for await (const event of streamJsonl(process.stdin, schema)) {
 *   if (event instanceof Error) {
 *     console.warn(`line ${event.line}: ${event.message}`);
 *     continue;
 *   }
 *   event.type; // the schema's output type
 * }
 */
export function streamJsonl<T = unknown>(source: Source): AsyncGenerator<T | JsonParseError>;
export function streamJsonl<S extends StandardSchemaV1>(
  source: Source,
  schema: S,
): AsyncGenerator<Output<S> | JsonParseError | ValidationError>;
export function streamJsonl(source: Source, schema?: StandardSchemaV1): AsyncGenerator<unknown> {
  return iterate(() => source, schema, false);
}

/**
 * {@link streamJsonl} for a file: opens it with `fs.createReadStream` on the first
 * read and closes it when the loop ends or breaks. A failed open or read (`ENOENT`,
 * `EISDIR` …) is yielded as the `fs` error, as the last item, instead of being thrown.
 *
 * @example
 * for await (const event of streamJsonlFile("events.jsonl", schema)) {
 *   if (event instanceof Error) {
 *     if (!("line" in event)) throw event; // the file couldn't be read
 *     continue; // a bad line
 *   }
 *   event.type;
 * }
 */
export function streamJsonlFile<T = unknown>(
  path: PathLike,
): AsyncGenerator<T | JsonParseError | NodeJS.ErrnoException>;
export function streamJsonlFile<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): AsyncGenerator<Output<S> | JsonParseError | ValidationError | NodeJS.ErrnoException>;
export function streamJsonlFile(
  path: PathLike,
  schema?: StandardSchemaV1,
): AsyncGenerator<unknown> {
  return iterate(() => createReadStream(path), schema, true);
}

/**
 * {@link streamJsonl}, but yields arrays: every complete line of each chunk the source
 * delivers, parsed or as its error, in order. Handing over one array per chunk instead
 * of one value per line is markedly faster for large inputs. The batch size follows the
 * source's chunks and isn't fixed; a batch is never empty.
 *
 * @example
 * for await (const batch of streamJsonlBatches(process.stdin, schema)) {
 *   for (const event of batch) {
 *     if (event instanceof Error) continue;
 *     event.type;
 *   }
 * }
 */
export function streamJsonlBatches<T = unknown>(
  source: Source,
): AsyncGenerator<(T | JsonParseError)[]>;
export function streamJsonlBatches<S extends StandardSchemaV1>(
  source: Source,
  schema: S,
): AsyncGenerator<(Output<S> | JsonParseError | ValidationError)[]>;
export function streamJsonlBatches(
  source: Source,
  schema?: StandardSchemaV1,
): AsyncGenerator<unknown[]> {
  return iterateBatches(() => source, schema, false);
}

/**
 * {@link streamJsonlFile}, but yields arrays like {@link streamJsonlBatches}. A failed
 * open or read is yielded as a last batch holding only the `fs` error.
 *
 * @example
 * for await (const batch of streamJsonlFileBatches("events.jsonl", schema)) {
 *   for (const event of batch) {
 *     if (event instanceof Error) continue;
 *     event.type;
 *   }
 * }
 */
export function streamJsonlFileBatches<T = unknown>(
  path: PathLike,
): AsyncGenerator<(T | JsonParseError | NodeJS.ErrnoException)[]>;
export function streamJsonlFileBatches<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): AsyncGenerator<(Output<S> | JsonParseError | ValidationError | NodeJS.ErrnoException)[]>;
export function streamJsonlFileBatches(
  path: PathLike,
  schema?: StandardSchemaV1,
): AsyncGenerator<unknown[]> {
  return iterateBatches(() => createReadStream(path), schema, true);
}
