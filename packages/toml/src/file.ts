import { readFileSync, type PathLike } from "node:fs";
import { readFile } from "node:fs/promises";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import type { TomlParseError } from "./Error/TomlParseError";
import type { ValidationError } from "./Error/ValidationError";
import { parseToml, parseTomlSync, type TomlTable } from "./parse";

type FsError = NodeJS.ErrnoException;
type Output<S extends StandardSchemaV1> = StandardSchemaV1.InferOutput<S>;

/**
 * Reads a file and parses it with {@link parseToml}. A failed read (`ENOENT` …) is
 * returned as the `fs` error instead of being thrown. {@link readTomlSync} is the
 * synchronous version.
 *
 * @example
 * const config = await readToml("config.toml", schema);
 * if (config instanceof Error) return;
 */
export async function readToml<T = TomlTable>(
  path: PathLike,
): Promise<T | TomlParseError | FsError>;
export async function readToml<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Promise<Output<S> | TomlParseError | ValidationError | FsError>;
export async function readToml(path: PathLike, schema?: StandardSchemaV1): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (error) {
    return error as FsError;
  }
  return schema ? parseToml(text, schema) : parseToml(text);
}

/**
 * The synchronous version of {@link readToml}.
 *
 * @example
 * const config = readTomlSync("config.toml");
 * if (config instanceof Error) return;
 */
export function readTomlSync<T = TomlTable>(path: PathLike): T | TomlParseError | FsError;
export function readTomlSync<S extends StandardSchemaV1>(
  path: PathLike,
  schema: S,
): Output<S> | TomlParseError | ValidationError | FsError;
export function readTomlSync(path: PathLike, schema?: StandardSchemaV1): unknown {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    return error as FsError;
  }
  return schema ? parseTomlSync(text, schema) : parseTomlSync(text);
}
