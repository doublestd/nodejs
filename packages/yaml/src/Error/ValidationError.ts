import type { StandardSchemaV1 } from "@standard-schema/spec";

/**
 * Returned by the parsers when a schema is passed and the parsed value fails
 * validation. `issues` holds the Standard Schema issues. For `parseYamlAll` and
 * `readYamlAll`, each issue's `path` starts with the index of the failing document.
 *
 * @example
 * if (value instanceof ValidationError) console.error(value.issues);
 */
export class ValidationError extends Error {
  constructor(readonly issues: readonly StandardSchemaV1.Issue[]) {
    super(issues.map((issue) => issue.message).join("\n"));
  }
}
