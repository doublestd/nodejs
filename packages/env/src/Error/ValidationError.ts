import type { StandardSchemaV1 } from "@standard-schema/spec";

function formatIssue(issue: StandardSchemaV1.Issue): string {
  const path = issue.path
    ?.map((segment) => String(typeof segment === "object" ? segment.key : segment))
    .join(".");
  return path ? `${path}: ${issue.message}` : issue.message;
}

/**
 * Returned by `parseEnv` when the environment doesn't match the schema. `issues`
 * holds the Standard Schema issues; the message lists them as `NAME: message`, one
 * per line. `parseEnv` adds only names; an issue's text is whatever the schema
 * library wrote, and some libraries include the received value.
 *
 * @example
 * if (env instanceof ValidationError) {
 *   console.error(env.message);
 *   process.exit(1);
 * }
 */
export class ValidationError extends Error {
  constructor(readonly issues: readonly StandardSchemaV1.Issue[]) {
    super(issues.map(formatIssue).join("\n"));
  }
}
