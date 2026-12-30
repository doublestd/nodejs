import type { StandardSchemaV1 } from "@standard-schema/spec";

/**
 * Returned by the parsers when a schema is passed and the parsed value fails
 * validation. `issues` holds the Standard Schema issues. For `parseJsonl`, each
 * issue's `path` starts with the index of the failing record; for `streamJsonl`,
 * `line` is the 1-based line of the failing record.
 *
 * @example
 * if (value instanceof ValidationError) console.error(value.issues);
 */
export class ValidationError extends Error {
  constructor(
    readonly issues: readonly StandardSchemaV1.Issue[],
    readonly line?: number,
  ) {
    super(issues.map((issue) => issue.message).join("\n"));
  }
}
