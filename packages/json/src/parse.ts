import type { StandardSchemaV1 } from "@standard-schema/spec";
import { JsonParseError } from "./Error/JsonParseError";
import { ValidationError } from "./Error/ValidationError";
import { notStringError } from "./input";
import { stripJsonc } from "./jsonc";

type Validated<S extends StandardSchemaV1> = Promise<
  StandardSchemaV1.InferOutput<S> | JsonParseError | ValidationError
>;

function parseOrError(text: string, line?: number): unknown {
  // JSON.parse would coerce a non-string (`JSON.parse(1)` is 1), hiding the caller's bug.
  if (typeof text !== "string") return notStringError();
  try {
    return JSON.parse(text);
  } catch (cause) {
    return new JsonParseError((cause as Error).message, line, { cause });
  }
}

async function validate(schema: StandardSchemaV1, value: unknown) {
  if (value instanceof JsonParseError) return value;
  const result = await schema["~standard"].validate(value);
  return result.issues ? new ValidationError(result.issues) : result.value;
}

/**
 * Parses JSON like `JSON.parse`, but returns a {@link JsonParseError} instead of
 * throwing. The result is `unknown` by default; pass a type argument such as
 * `parseJson<any>(text)` to get `JSON.parse`'s unchecked typing. With a Standard
 * Schema it resolves to the schema's output, or a {@link ValidationError}.
 *
 * @example
 * const value = parseJson(text);
 * if (value instanceof JsonParseError) return;
 *
 * const loose = parseJson<any>(text); // any, like JSON.parse
 *
 * const user = await parseJson(text, z.object({ name: z.string() }));
 * if (user instanceof Error) return;
 * user.name; // string
 */
export function parseJson<T = unknown>(text: string): T | JsonParseError;
export function parseJson<S extends StandardSchemaV1>(text: string, schema: S): Validated<S>;
export function parseJson(text: string, schema?: StandardSchemaV1): unknown {
  const value = parseOrError(text);
  return schema ? validate(schema, value) : value;
}

/**
 * Parses JSONC: JSON with `//` and `/* *\/` comments and trailing commas, as in
 * `tsconfig.json` or VS Code settings. Errors are returned like {@link parseJson}.
 *
 * @example
 * const config = await parseJsonc(await readFile("tsconfig.json", "utf8"), schema);
 * if (config instanceof Error) return;
 */
export function parseJsonc<T = unknown>(text: string): T | JsonParseError;
export function parseJsonc<S extends StandardSchemaV1>(text: string, schema: S): Validated<S>;
export function parseJsonc(text: string, schema?: StandardSchemaV1): unknown {
  const json = stripJsonc(text);
  const value = json instanceof JsonParseError ? json : parseOrError(json);
  return schema ? validate(schema, value) : value;
}

/**
 * Parses JSONL (JSON Lines): one JSON value per line. Blank lines are skipped.
 * Returns the values as an array, or a {@link JsonParseError} whose `line` is the
 * first line that failed. With a schema, every record is validated and the
 * issues of all failing records are collected into one {@link ValidationError}.
 *
 * @example
 * const events = await parseJsonl(text, z.object({ type: z.string() }));
 * if (events instanceof Error) return;
 * events[0]?.type; // string
 */
export function parseJsonl<T = unknown>(text: string): T[] | JsonParseError;
export function parseJsonl<S extends StandardSchemaV1>(
  text: string,
  schema: S,
): Promise<StandardSchemaV1.InferOutput<S>[] | JsonParseError | ValidationError>;
export function parseJsonl(text: string, schema?: StandardSchemaV1): unknown {
  if (typeof text !== "string")
    return schema ? Promise.resolve(notStringError()) : notStringError();
  const values: unknown[] = [];
  const lines = text.split("\n");
  for (const [index, line] of lines.entries()) {
    if (line.trim() === "") continue;
    const value = parseOrError(line, index + 1);
    if (value instanceof JsonParseError) return schema ? Promise.resolve(value) : value;
    values.push(value);
  }
  return schema ? validateAll(schema, values) : values;
}

async function validateAll(schema: StandardSchemaV1, values: unknown[]) {
  const results = await Promise.all(values.map((value) => schema["~standard"].validate(value)));
  const issues = results.flatMap((result, index) =>
    (result.issues ?? []).map((issue) => ({ ...issue, path: [index, ...(issue.path ?? [])] })),
  );
  if (issues.length > 0) return new ValidationError(issues);
  return results.map((result) => (result as StandardSchemaV1.SuccessResult<unknown>).value);
}
