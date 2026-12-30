import { readFileSync, type PathLike } from "node:fs";
import { readFile } from "node:fs/promises";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import type { JsonParseError } from "./Error/JsonParseError";
import type { ValidationError } from "./Error/ValidationError";
import {
  parseJson,
  parseJsonSync,
  parseJsonc,
  parseJsoncSync,
  parseJsonl,
  parseJsonlSync,
} from "./parse";

type FsError = NodeJS.ErrnoException;
type Output<S extends StandardSchemaV1> = StandardSchemaV1.InferOutput<S>;

async function readText(path: PathLike): Promise<string | FsError> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    return error as FsError;
  }
}

function readTextSync(path: PathLike): string | FsError {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    return error as FsError;
  }
}

/**
 * Reads a file and parses it with {@link parseJson}. A failed read (`ENOENT`,
 * `EACCES` …) is returned as the `fs` error instead of being thrown.
 * {@link readJsonSync} is the synchronous version.
 *
 * @example
 * const pkg = await readJson("package.json", z.object({ name: z.string() }));
 * if (pkg instanceof Error) return;
 * pkg.name; // string
 */
export async function readJson<T = unknown>(path: PathLike): Promise<T | JsonParseError | FsError>;
export async function readJson<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Promise<Output<S> | JsonParseError | ValidationError | FsError>;
export async function readJson(path: PathLike, schema?: StandardSchemaV1): Promise<unknown> {
  const text = await readText(path);
  if (text instanceof Error) return text;
  return schema ? parseJson(text, schema) : parseJson(text);
}

/**
 * The synchronous version of {@link readJson}.
 *
 * @example
 * const pkg = readJsonSync("package.json");
 * if (pkg instanceof Error) return;
 */
export function readJsonSync<T = unknown>(path: PathLike): T | JsonParseError | FsError;
export function readJsonSync<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Output<S> | JsonParseError | ValidationError | FsError;
export function readJsonSync(path: PathLike, schema?: StandardSchemaV1): unknown {
  const text = readTextSync(path);
  if (text instanceof Error) return text;
  return schema ? parseJsonSync(text, schema) : parseJsonSync(text);
}

/**
 * Reads a file and parses it with {@link parseJsonc}. Errors are returned like
 * {@link readJson}. {@link readJsoncSync} is the synchronous version.
 *
 * @example
 * const tsconfig = await readJsonc("tsconfig.json");
 * if (tsconfig instanceof Error) return;
 */
export async function readJsonc<T = unknown>(path: PathLike): Promise<T | JsonParseError | FsError>;
export async function readJsonc<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Promise<Output<S> | JsonParseError | ValidationError | FsError>;
export async function readJsonc(path: PathLike, schema?: StandardSchemaV1): Promise<unknown> {
  const text = await readText(path);
  if (text instanceof Error) return text;
  return schema ? parseJsonc(text, schema) : parseJsonc(text);
}

/**
 * The synchronous version of {@link readJsonc}.
 *
 * @example
 * const tsconfig = readJsoncSync("tsconfig.json");
 * if (tsconfig instanceof Error) return;
 */
export function readJsoncSync<T = unknown>(path: PathLike): T | JsonParseError | FsError;
export function readJsoncSync<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Output<S> | JsonParseError | ValidationError | FsError;
export function readJsoncSync(path: PathLike, schema?: StandardSchemaV1): unknown {
  const text = readTextSync(path);
  if (text instanceof Error) return text;
  return schema ? parseJsoncSync(text, schema) : parseJsoncSync(text);
}

/**
 * Reads a whole file and parses it with {@link parseJsonl}. For files too large to
 * hold in memory, use `streamJsonl(createReadStream(path))` instead.
 * {@link readJsonlSync} is the synchronous version.
 *
 * @example
 * const rows = await readJsonl("events.jsonl", z.object({ type: z.string() }));
 * if (rows instanceof Error) return;
 */
export async function readJsonl<T = unknown>(
  path: PathLike,
): Promise<T[] | JsonParseError | FsError>;
export async function readJsonl<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Promise<Output<S>[] | JsonParseError | ValidationError | FsError>;
export async function readJsonl(path: PathLike, schema?: StandardSchemaV1): Promise<unknown> {
  const text = await readText(path);
  if (text instanceof Error) return text;
  return schema ? parseJsonl(text, schema) : parseJsonl(text);
}

/**
 * The synchronous version of {@link readJsonl}.
 *
 * @example
 * const rows = readJsonlSync("events.jsonl");
 * if (rows instanceof Error) return;
 */
export function readJsonlSync<T = unknown>(path: PathLike): T[] | JsonParseError | FsError;
export function readJsonlSync<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Output<S>[] | JsonParseError | ValidationError | FsError;
export function readJsonlSync(path: PathLike, schema?: StandardSchemaV1): unknown {
  const text = readTextSync(path);
  if (text instanceof Error) return text;
  return schema ? parseJsonlSync(text, schema) : parseJsonlSync(text);
}
