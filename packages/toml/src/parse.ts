import type { StandardSchemaV1 } from "@standard-schema/spec";
import { TomlError, parse } from "smol-toml";
import { TomlParseError } from "./Error/TomlParseError";
import type { ValidationError } from "./Error/ValidationError";
import { check, checkSync } from "./validate";

type Output<S extends StandardSchemaV1> = StandardSchemaV1.InferOutput<S>;

/** A parsed TOML document. Its root is always a table. */
export type TomlTable = Record<string, unknown>;

function decode(text: string): unknown {
  if (typeof text !== "string") return new TomlParseError("Input must be a string.");
  try {
    return parse(text);
  } catch (cause) {
    if (cause instanceof TomlError) {
      return new TomlParseError(cause.message, cause.line, cause.column, { cause });
    }
    return new TomlParseError((cause as Error).message, undefined, undefined, { cause });
  }
}

/**
 * Parses a TOML document, returning a {@link TomlParseError} instead of throwing. The
 * result is a `TomlTable` by default; pass a type argument such as `parseToml<any>(text)`
 * for unchecked typing. With a Standard Schema it resolves to the schema's output, or a
 * {@link ValidationError}. {@link parseTomlSync} is the synchronous version.
 *
 * Dates and times become `TomlDate` (a `Date` subclass), tables are objects without a
 * prototype, and an integer too large for a JavaScript number is an error rather than
 * a silently rounded value.
 *
 * @example
 * const manifest = await parseToml(text, z.object({ package: z.object({ name: z.string() }) }));
 * if (manifest instanceof Error) return;
 * manifest.package.name; // string
 */
export async function parseToml<T = TomlTable>(text: string): Promise<T | TomlParseError>;
export async function parseToml<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Promise<Output<S> | TomlParseError | ValidationError>;
export async function parseToml(text: string, schema?: StandardSchemaV1): Promise<unknown> {
  return check(schema, decode(text));
}

/**
 * The synchronous version of {@link parseToml}. Throws a `TypeError` if the schema
 * validates asynchronously.
 *
 * @example
 * const config = parseTomlSync<any>(text);
 * if (config instanceof TomlParseError) return;
 */
export function parseTomlSync<T = TomlTable>(text: string): T | TomlParseError;
export function parseTomlSync<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Output<S> | TomlParseError | ValidationError;
export function parseTomlSync(text: string, schema?: StandardSchemaV1): unknown {
  return checkSync(schema, decode(text));
}
