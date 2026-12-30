import type { StandardSchemaV1 } from "@standard-schema/spec";

/**
 * Returned by `safeFetch` when `options.jsonValidateSchema` is set and the response
 * body isn't valid JSON or fails schema validation. `issues` holds the
 * Standard Schema issues.
 *
 * @example
 * if (res instanceof ValidationError) console.error(res.issues);
 */
export class ValidationError extends Error {
  constructor(readonly issues: readonly StandardSchemaV1.Issue[]) {
    super(issues.map((issue) => issue.message).join("\n"));
  }
}
