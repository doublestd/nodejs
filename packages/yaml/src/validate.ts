import type { StandardSchemaV1 } from "@standard-schema/spec";
import { ValidationError } from "./Error/ValidationError";

type Result = StandardSchemaV1.Result<unknown>;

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

/** Validates `value` unless there is no schema or parsing already failed. */
export function checkSync(schema: StandardSchemaV1 | undefined, value: unknown): unknown {
  if (!schema || value instanceof Error) return value;
  return toValue(validateSync(schema, value));
}

export async function check(schema: StandardSchemaV1 | undefined, value: unknown) {
  if (!schema || value instanceof Error) return value;
  return toValue(await schema["~standard"].validate(value));
}

/** Validates each value; issue paths start with the value's index. */
export function checkAllSync(schema: StandardSchemaV1 | undefined, values: unknown) {
  if (!schema || !Array.isArray(values)) return values;
  return toValues(values.map((value) => validateSync(schema, value)));
}

export async function checkAll(schema: StandardSchemaV1 | undefined, values: unknown) {
  if (!schema || !Array.isArray(values)) return values;
  return toValues(await Promise.all(values.map((value) => schema["~standard"].validate(value))));
}
