import type { StandardSchemaV1 } from "@standard-schema/spec";
import { ValidationError } from "./Error/ValidationError";

/** The shape of `process.env`. */
export type EnvSource = Readonly<Record<string, string | undefined>>;

/**
 * Validates environment variables with a Standard Schema (zod, valibot, arktype …)
 * and resolves to the schema's typed output, or a {@link ValidationError}.
 *
 * Reads `process.env` unless `source` is given. Empty values (`PORT=`) count as unset,
 * so a schema default or a "required" error applies instead of coercing `""`
 * to `0` or `false`. The schema gets a plain copy, so it can't change `process.env`.
 *
 * @example
 * const env = await parseEnv(
 *   z.object({ PORT: z.coerce.number().default(3000), DATABASE_URL: z.url() }),
 * );
 * if (env instanceof ValidationError) {
 *   console.error(env.message);
 *   process.exit(1);
 * }
 * env.PORT; // number
 */
export async function parseEnv<S extends StandardSchemaV1>(
  schema: S,
  source: EnvSource = process.env,
): Promise<StandardSchemaV1.InferOutput<S> | ValidationError> {
  // fromEntries defines own properties, so a variable named `__proto__` can't set the prototype.
  const env = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value !== ""),
  );
  const result = await schema["~standard"].validate(env);
  return result.issues ? new ValidationError(result.issues) : result.value;
}

/**
 * {@link parseEnv}, but throws the {@link ValidationError} instead of returning it.
 * For startup code where a bad environment should stop the process anyway.
 *
 * @example
 * const env = await parseEnvOrThrow(z.object({ DATABASE_URL: z.url() }));
 * env.DATABASE_URL; // string
 */
export async function parseEnvOrThrow<S extends StandardSchemaV1>(
  schema: S,
  source: EnvSource = process.env,
): Promise<StandardSchemaV1.InferOutput<S>> {
  const env = await parseEnv(schema, source);
  if (env instanceof ValidationError) throw env;
  return env;
}
