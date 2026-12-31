import type { StandardSchemaV1 } from "@standard-schema/spec";
import { parseAllDocuments, type YAMLError } from "yaml";
import { YamlParseError } from "./Error/YamlParseError";
import type { ValidationError } from "./Error/ValidationError";
import { check, checkAll, checkAllSync, checkSync } from "./validate";

type Output<S extends StandardSchemaV1> = StandardSchemaV1.InferOutput<S>;

function toParseError(error: YAMLError): YamlParseError {
  const [start] = error.linePos ?? [];
  return new YamlParseError(error.message, start?.line, start?.col, { cause: error });
}

function decodeAll(text: string): unknown[] | YamlParseError {
  if (typeof text !== "string") return new YamlParseError("Input must be a string.");
  try {
    // parseAllDocuments reports problems on each document instead of throwing, and unlike
    // YAML.parse it never prints warnings (an unknown tag, say) through process.emitWarning.
    const values: unknown[] = [];
    for (const document of parseAllDocuments(text)) {
      const [error] = document.errors;
      if (error) return toParseError(error);
      // toJS stops alias expansion past 100 aliases ("billion laughs") with a ReferenceError.
      values.push(document.toJS());
    }
    return values;
  } catch (cause) {
    return new YamlParseError((cause as Error).message, undefined, undefined, { cause });
  }
}

function decode(text: string): unknown {
  const values = decodeAll(text);
  if (values instanceof YamlParseError) return values;
  if (values.length > 1) {
    return new YamlParseError("The input holds more than one document. Use parseYamlAll.");
  }
  // An empty input is an empty document, which YAML reads as null.
  return values[0] ?? null;
}

/**
 * Parses one YAML document, returning a {@link YamlParseError} instead of throwing.
 * The result is `unknown` by default; pass a type argument such as `parseYaml<any>(text)`
 * for unchecked typing. With a Standard Schema it resolves to the schema's output, or
 * a {@link ValidationError}. {@link parseYamlSync} is the synchronous version.
 *
 * Uses YAML 1.2's core schema: dates stay strings and `<<` merge keys aren't applied,
 * so the result matches what the same data would give as JSON. Duplicate keys and
 * more than one document (`---`) are errors; use {@link parseYamlAll} for several.
 *
 * @example
 * const config = await parseYaml(text, z.object({ port: z.number() }));
 * if (config instanceof Error) return;
 * config.port; // number
 */
export async function parseYaml<T = unknown>(text: string): Promise<T | YamlParseError>;
export async function parseYaml<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Promise<Output<S> | YamlParseError | ValidationError>;
export async function parseYaml(text: string, schema?: StandardSchemaV1): Promise<unknown> {
  return check(schema, decode(text));
}

/**
 * The synchronous version of {@link parseYaml}. Throws a `TypeError` if the schema
 * validates asynchronously.
 *
 * @example
 * const config = parseYamlSync<any>(text);
 * if (config instanceof YamlParseError) return;
 */
export function parseYamlSync<T = unknown>(text: string): T | YamlParseError;
export function parseYamlSync<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Output<S> | YamlParseError | ValidationError;
export function parseYamlSync(text: string, schema?: StandardSchemaV1): unknown {
  return checkSync(schema, decode(text));
}

/**
 * Parses a YAML stream of documents separated by `---`, such as a multi-resource
 * Kubernetes manifest, into an array. With a schema every document is validated, and
 * the issues of all failing documents are collected into one {@link ValidationError}
 * whose issue paths start with the document's index. {@link parseYamlAllSync} is the
 * synchronous version.
 *
 * @example
 * const resources = await parseYamlAll(text, z.object({ kind: z.string() }));
 * if (resources instanceof Error) return;
 * resources.map((resource) => resource.kind);
 */
export async function parseYamlAll<T = unknown>(text: string): Promise<T[] | YamlParseError>;
export async function parseYamlAll<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Promise<Output<S>[] | YamlParseError | ValidationError>;
export async function parseYamlAll(text: string, schema?: StandardSchemaV1): Promise<unknown> {
  return checkAll(schema, decodeAll(text));
}

/**
 * The synchronous version of {@link parseYamlAll}. Throws a `TypeError` if the schema
 * validates asynchronously.
 *
 * @example
 * const documents = parseYamlAllSync(text);
 * if (documents instanceof YamlParseError) return;
 */
export function parseYamlAllSync<T = unknown>(text: string): T[] | YamlParseError;
export function parseYamlAllSync<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Output<S>[] | YamlParseError | ValidationError;
export function parseYamlAllSync(text: string, schema?: StandardSchemaV1): unknown {
  return checkAllSync(schema, decodeAll(text));
}
