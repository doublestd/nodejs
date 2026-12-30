import type { StandardSchemaV1 } from "@standard-schema/spec";

/**
 * Returned by `safeFetch` when `options.schema` is set and the response
 * body isn't valid JSON or fails schema validation.
 */
export class ValidationError extends Error {
  constructor(readonly issues: readonly StandardSchemaV1.Issue[]) {
    super(issues.map((issue) => issue.message).join("\n"));
  }
}
