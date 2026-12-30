import type { StandardSchemaV1 } from "@standard-schema/spec";
import { JsonParseError } from "./Error/JsonParseError";
import { ValidationError } from "./Error/ValidationError";
import { parseOrError, readInput } from "./input";
import { stripJsonc } from "./jsonc";

type Output<S extends StandardSchemaV1> = StandardSchemaV1.InferOutput<S>;
type Result = StandardSchemaV1.Result<unknown>;

function decodeJson(text: string): unknown {
  const input = readInput(text);
  return input instanceof JsonParseError ? input : parseOrError(input);
}

function decodeJsonc(text: string): unknown {
  const json = stripJsonc(text);
  return json instanceof JsonParseError ? json : parseOrError(json);
}

function decodeJsonl(text: string): unknown[] | JsonParseError {
  const input = readInput(text);
  if (input instanceof JsonParseError) return input;
  const values: unknown[] = [];
  for (const [index, line] of input.split("\n").entries()) {
    if (line.trim() === "") continue;
    const value = parseOrError(line, index + 1);
    if (value instanceof JsonParseError) return value;
    values.push(value);
  }
  return values;
}

function validateSync(schema: StandardSchemaV1, value: unknown): Result {
  const result = schema["~standard"].validate(value);
  // A schema with async checks can't be honoured synchronously; that's a caller bug, not bad input.
  if (result instanceof Promise) {
    throw new TypeError("The schema validates asynchronously. Use the async parser instead.");
  }
  return result;
}

function toValue(result: Result): unknown {
  return result.issues ? new ValidationError(result.issues) : result.value;
}

function toValues(results: Result[]): unknown[] | ValidationError {
  const issues = results.flatMap((result, index) =>
    (result.issues ?? []).map((issue) => ({ ...issue, path: [index, ...(issue.path ?? [])] })),
  );
  if (issues.length > 0) return new ValidationError(issues);
  return results.map((result) => (result as StandardSchemaV1.SuccessResult<unknown>).value);
}

function checkSync(schema: StandardSchemaV1 | undefined, value: unknown): unknown {
  if (!schema || value instanceof JsonParseError) return value;
  return toValue(validateSync(schema, value));
}

async function check(schema: StandardSchemaV1 | undefined, value: unknown): Promise<unknown> {
  if (!schema || value instanceof JsonParseError) return value;
  return toValue(await schema["~standard"].validate(value));
}

function checkAllSync(schema: StandardSchemaV1 | undefined, values: unknown[] | JsonParseError) {
  if (!schema || values instanceof JsonParseError) return values;
  return toValues(values.map((value) => validateSync(schema, value)));
}

async function checkAll(schema: StandardSchemaV1 | undefined, values: unknown[] | JsonParseError) {
  if (!schema || values instanceof JsonParseError) return values;
  return toValues(await Promise.all(values.map((value) => schema["~standard"].validate(value))));
}

/**
 * Parses JSON like `JSON.parse`, but returns a {@link JsonParseError} instead of
 * throwing, and ignores a leading BOM. The result is `unknown` by default; pass a
 * type argument such as `parseJson<any>(text)` to get `JSON.parse`'s unchecked
 * typing. With a Standard Schema it resolves to the schema's output, or a
 * {@link ValidationError}. {@link parseJsonSync} is the synchronous version.
 *
 * @example
 * const value = await parseJson(text);
 * if (value instanceof JsonParseError) return;
 *
 * const user = await parseJson(text, z.object({ name: z.string() }));
 * if (user instanceof Error) return;
 * user.name; // string
 */
export async function parseJson<T = unknown>(text: string): Promise<T | JsonParseError>;
export async function parseJson<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Promise<Output<S> | JsonParseError | ValidationError>;
export async function parseJson(text: string, schema?: StandardSchemaV1): Promise<unknown> {
  return check(schema, decodeJson(text));
}

/**
 * The synchronous version of {@link parseJson}. Throws a `TypeError` if the schema
 * validates asynchronously (for example, zod's async refinements).
 *
 * @example
 * const value = parseJsonSync<any>(text); // any, like JSON.parse
 * if (value instanceof JsonParseError) return;
 */
export function parseJsonSync<T = unknown>(text: string): T | JsonParseError;
export function parseJsonSync<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Output<S> | JsonParseError | ValidationError;
export function parseJsonSync(text: string, schema?: StandardSchemaV1): unknown {
  return checkSync(schema, decodeJson(text));
}

/**
 * Parses JSONC: JSON with `//` and `/* *\/` comments and trailing commas, as in
 * `tsconfig.json` or VS Code settings. Errors are returned like {@link parseJson}.
 * {@link parseJsoncSync} is the synchronous version.
 *
 * @example
 * const config = await parseJsonc(text, schema);
 * if (config instanceof Error) return;
 */
export async function parseJsonc<T = unknown>(text: string): Promise<T | JsonParseError>;
export async function parseJsonc<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Promise<Output<S> | JsonParseError | ValidationError>;
export async function parseJsonc(text: string, schema?: StandardSchemaV1): Promise<unknown> {
  return check(schema, decodeJsonc(text));
}

/**
 * The synchronous version of {@link parseJsonc}. Throws a `TypeError` if the schema
 * validates asynchronously.
 *
 * @example
 * const config = parseJsoncSync(text);
 * if (config instanceof JsonParseError) return;
 */
export function parseJsoncSync<T = unknown>(text: string): T | JsonParseError;
export function parseJsoncSync<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Output<S> | JsonParseError | ValidationError;
export function parseJsoncSync(text: string, schema?: StandardSchemaV1): unknown {
  return checkSync(schema, decodeJsonc(text));
}

/**
 * Parses JSONL (JSON Lines): one JSON value per line. Blank lines are skipped.
 * Resolves to the values as an array, or a {@link JsonParseError} whose `line` is the
 * first line that failed. With a schema, every record is validated and the
 * issues of all failing records are collected into one {@link ValidationError}.
 * {@link parseJsonlSync} is the synchronous version.
 *
 * @example
 * const events = await parseJsonl(text, z.object({ type: z.string() }));
 * if (events instanceof Error) return;
 * events[0]?.type; // string
 */
export async function parseJsonl<T = unknown>(text: string): Promise<T[] | JsonParseError>;
export async function parseJsonl<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Promise<Output<S>[] | JsonParseError | ValidationError>;
export async function parseJsonl(text: string, schema?: StandardSchemaV1): Promise<unknown> {
  return checkAll(schema, decodeJsonl(text));
}

/**
 * The synchronous version of {@link parseJsonl}. Throws a `TypeError` if the schema
 * validates asynchronously.
 *
 * @example
 * const rows = parseJsonlSync(text);
 * if (rows instanceof JsonParseError) console.error(rows.line);
 */
export function parseJsonlSync<T = unknown>(text: string): T[] | JsonParseError;
export function parseJsonlSync<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Output<S>[] | JsonParseError | ValidationError;
export function parseJsonlSync(text: string, schema?: StandardSchemaV1): unknown {
  return checkAllSync(schema, decodeJsonl(text));
}
