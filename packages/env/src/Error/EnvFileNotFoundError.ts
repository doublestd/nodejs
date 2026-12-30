import type { PathLike } from "node:fs";

/**
 * Returned by `loadEnv` when the `.env` file doesn't exist. `path` is the file it
 * looked for; `cause` is the original `ENOENT` error.
 *
 * @example
 * let env = await loadEnv(schema);
 * if (env instanceof EnvFileNotFoundError) env = await parseEnv(schema); // .env is optional
 */
export class EnvFileNotFoundError extends Error {
  constructor(
    readonly path: PathLike,
    options?: ErrorOptions,
  ) {
    super(`Env file not found: ${String(path)}`, options);
  }
}
