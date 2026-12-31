import { readFileSync, type PathLike } from "node:fs";
import { readFile } from "node:fs/promises";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import type { ValidationError } from "./Error/ValidationError";
import type { YamlParseError } from "./Error/YamlParseError";
import { parseYaml, parseYamlAll, parseYamlAllSync, parseYamlSync } from "./parse";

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
 * Reads a file and parses it with {@link parseYaml}. A failed read (`ENOENT` …) is
 * returned as the `fs` error instead of being thrown. {@link readYamlSync} is the
 * synchronous version.
 *
 * @example
 * const config = await readYaml("config.yaml", schema);
 * if (config instanceof Error) return;
 */
export async function readYaml<T = unknown>(path: PathLike): Promise<T | YamlParseError | FsError>;
export async function readYaml<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Promise<Output<S> | YamlParseError | ValidationError | FsError>;
export async function readYaml(path: PathLike, schema?: StandardSchemaV1): Promise<unknown> {
  const text = await readText(path);
  if (text instanceof Error) return text;
  return schema ? parseYaml(text, schema) : parseYaml(text);
}

/**
 * The synchronous version of {@link readYaml}.
 *
 * @example
 * const config = readYamlSync("config.yaml");
 * if (config instanceof Error) return;
 */
export function readYamlSync<T = unknown>(path: PathLike): T | YamlParseError | FsError;
export function readYamlSync<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Output<S> | YamlParseError | ValidationError | FsError;
export function readYamlSync(path: PathLike, schema?: StandardSchemaV1): unknown {
  const text = readTextSync(path);
  if (text instanceof Error) return text;
  return schema ? parseYamlSync(text, schema) : parseYamlSync(text);
}

/**
 * Reads a file and parses it with {@link parseYamlAll}. {@link readYamlAllSync} is the
 * synchronous version.
 *
 * @example
 * const resources = await readYamlAll("manifests.yaml");
 * if (resources instanceof Error) return;
 */
export async function readYamlAll<T = unknown>(
  path: PathLike,
): Promise<T[] | YamlParseError | FsError>;
export async function readYamlAll<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Promise<Output<S>[] | YamlParseError | ValidationError | FsError>;
export async function readYamlAll(path: PathLike, schema?: StandardSchemaV1): Promise<unknown> {
  const text = await readText(path);
  if (text instanceof Error) return text;
  return schema ? parseYamlAll(text, schema) : parseYamlAll(text);
}

/**
 * The synchronous version of {@link readYamlAll}.
 *
 * @example
 * const resources = readYamlAllSync("manifests.yaml");
 * if (resources instanceof Error) return;
 */
export function readYamlAllSync<T = unknown>(path: PathLike): T[] | YamlParseError | FsError;
export function readYamlAllSync<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Output<S>[] | YamlParseError | ValidationError | FsError;
export function readYamlAllSync(path: PathLike, schema?: StandardSchemaV1): unknown {
  const text = readTextSync(path);
  if (text instanceof Error) return text;
  return schema ? parseYamlAllSync(text, schema) : parseYamlAllSync(text);
}
