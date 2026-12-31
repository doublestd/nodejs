import type { StandardSchemaV1 } from "@standard-schema/spec";

/**
 * Returned by the parsers when a schema is passed and the parsed table fails
 * validation. `issues` holds the Standard Schema issues.
 *
 * @example
 * if (value instanceof ValidationError) console.error(value.issues);
 */
export class ValidationError extends Error {
  constructor(readonly issues: readonly StandardSchemaV1.Issue[]) {
    super(issues.map((issue) => issue.message).join("\n"));
  }
}
