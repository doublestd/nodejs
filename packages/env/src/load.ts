import type { PathLike } from "node:fs";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import { EnvFileNotFoundError } from "./Error/EnvFileNotFoundError";
import { ValidationError } from "./Error/ValidationError";
import { parseEnv } from "./env";

type FsError = NodeJS.ErrnoException;
type LoadError = ValidationError | EnvFileNotFoundError | FsError;

/**
 * Loads a `.env` file into `process.env` with `process.loadEnvFile()`, then validates
 * `process.env` with {@link parseEnv}. So it behaves exactly like
 * `process.loadEnvFile(path)`: a variable already set in the environment, even to an
 * empty string, is not overwritten. The file is loaded even if validation then fails.
 *
 * Resolves to the schema's typed output, a {@link ValidationError}, an
 * {@link EnvFileNotFoundError} when the file doesn't exist, or the error
 * `process.loadEnvFile()` raised for any other failed read (`EACCES`, a directory …).
 * Nothing is thrown.
 *
 * @example
 * const env = await loadEnv(z.object({ DATABASE_URL: z.url() }));
 * if (env instanceof Error) {
 *   console.error(env.message);
 *   process.exit(1);
 * }
 * env.DATABASE_URL; // string, and process.env.DATABASE_URL is set too
 */
export async function loadEnv<S extends StandardSchemaV1>(
  schema: S,
  path: PathLike = ".env",
): Promise<StandardSchemaV1.InferOutput<S> | LoadError> {
  try {
    process.loadEnvFile(path);
  } catch (error) {
    const fsError = error as FsError;
    if (fsError.code === "ENOENT") return new EnvFileNotFoundError(path, { cause: fsError });
    return fsError;
  }
  return parseEnv(schema);
}

/**
 * {@link loadEnv}, but throws the {@link ValidationError}, {@link EnvFileNotFoundError}
 * or `fs` error instead of returning it.
 *
 * @example
 * const env = await loadEnvOrThrow(z.object({ DATABASE_URL: z.url() }), ".env.local");
 * env.DATABASE_URL; // string
 */
export async function loadEnvOrThrow<S extends StandardSchemaV1>(
  schema: S,
  path: PathLike = ".env",
): Promise<StandardSchemaV1.InferOutput<S>> {
  const env = await loadEnv(schema, path);
  // A config schema doesn't output an Error, so any Error here is one of ours.
  if (env instanceof Error) throw env;
  return env as StandardSchemaV1.InferOutput<S>;
}
