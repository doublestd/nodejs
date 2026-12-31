# @doublestd/env

Node.js gives you `process.env` as `Record<string, string | undefined>`, and `process.loadEnvFile()`
to fill it from a `.env` file, but no way to check that the variables your app needs are there and
well-formed. `parseEnv` validates them once, at startup, with any
[Standard Schema](https://standardschema.dev) library (zod, valibot, arktype, ...) and gives you a
typed object back.

- Returns a `ValidationError` instead of throwing, listing every bad variable by name. `parseEnvOrThrow` throws it instead.
- Adds only variable names to the error message, never their values (see the note below on schema messages).
- Treats empty values (`PORT=`) as unset, so they fall back to defaults instead of becoming `0` or `false`.
- Validates a copy: the schema can't change `process.env`.
- `loadEnv` loads a `.env` file into `process.env`, like `process.loadEnvFile()`, and validates the result.

## Install

```sh
npm install @doublestd/env
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { ValidationError, parseEnv } from "@doublestd/env";
import { z } from "zod";

const env = await parseEnv(
  z.object({
    PORT: z.coerce.number().int().default(3000),
    DATABASE_URL: z.url(),
    DEBUG: z.stringbool().default(false),
  }),
);
if (env instanceof ValidationError) {
  console.error(`Invalid environment:\n${env.message}`);
  // DATABASE_URL: Invalid input: expected string, received undefined
  process.exit(1);
}

env.PORT; // number
```

If a bad environment should just stop the process, `parseEnvOrThrow` throws the `ValidationError`
instead of returning it:

```ts
import { parseEnvOrThrow } from "@doublestd/env";

const env = await parseEnvOrThrow(schema); // the schema's output; throws ValidationError
```

### Loading a `.env` file

`loadEnv` does `process.loadEnvFile()` and `parseEnv` in one call: it loads the file into
`process.env` and validates the result, and returns errors instead of throwing them.

```ts
import { EnvFileNotFoundError, loadEnv } from "@doublestd/env";

const env = await loadEnv(schema); // loads ./.env
// loadEnv(schema, ".env.local") for another file
if (env instanceof Error) {
  console.error(env.message); // ValidationError, EnvFileNotFoundError or another read error
  process.exit(1);
}
env.PORT; // number, and process.env.PORT is set too
```

- It calls `process.loadEnvFile()` itself, so `process.env` ends up exactly as that leaves it: a
  variable already set in the environment, even to an empty string, is not overwritten, and the file
  is parsed by Node (comments, quotes, `export` prefixes).
- When validating, an empty variable (`PORT=`) still counts as unset, as with `parseEnv`.
- The file is loaded even if validation then fails.
- A missing file returns an `EnvFileNotFoundError` (with `path`, and the `ENOENT` error as `cause`).
  Any other read error comes back as `process.loadEnvFile()` raised it. If the file is optional
  (present in development, absent in production), fall back to `parseEnv`:

```ts
let env = await loadEnv(schema);
if (env instanceof EnvFileNotFoundError) env = await parseEnv(schema);
```

`loadEnvOrThrow(schema, path?)` throws those errors instead of returning them.

### Validating another source

To validate something other than `process.env`, pass it as the second argument of `parseEnv`:

```ts
import { parseEnv as parseDotenv } from "node:util";

const env = await parseEnv(schema, parseDotenv(await readFile(".env.test", "utf8")));
```

## API

### `parseEnv(schema, source?)`

| Parameter | Type                                  | Description                                        |
| --------- | ------------------------------------- | -------------------------------------------------- |
| `schema`  | `StandardSchemaV1`                    | The schema the variables must match.               |
| `source`  | `Record<string, string \| undefined>` | The variables to validate. Default: `process.env`. |

Returns a `Promise` of the schema's output, or a `ValidationError`.

### `loadEnv(schema, path?)`

| Parameter | Type               | Description                                                |
| --------- | ------------------ | ---------------------------------------------------------- |
| `schema`  | `StandardSchemaV1` | The schema the variables must match.                       |
| `path`    | `PathLike`         | The `.env` file. Default: `.env` in the working directory. |

Loads the file into `process.env` with `process.loadEnvFile()`, then validates `process.env`.
Returns a `Promise` of the schema's output, a `ValidationError`, an `EnvFileNotFoundError`, or the
error `process.loadEnvFile()` raised for any other failed read (`NodeJS.ErrnoException`).

### `loadEnvOrThrow(schema, path?)`

Same parameters as `loadEnv`. Returns a `Promise` of the schema's output, and rejects with the
`ValidationError`, `EnvFileNotFoundError` or read error.

### `parseEnvOrThrow(schema, source?)`

Same parameters as `parseEnv`. Returns a `Promise` of the schema's output, and rejects with the
`ValidationError` when the variables don't match.

| Error                  | When                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `ValidationError`      | The variables don't match the schema. `issues` holds the Standard Schema issues; `message` lists them as `NAME: message`. |
| `EnvFileNotFoundError` | `loadEnv` didn't find the `.env` file. `path` is the file it looked for, `cause` the `ENOENT` error.                      |

Each issue's text comes from your schema library, and some libraries include the received value in
their default messages (valibot, arktype). zod's defaults don't. If a variable holds a secret, check
your library's messages or give that field a custom one before logging `message`.

## If Node.js adds it

doublestd fills gaps in Node.js. If Node.js ships an official API that does the same job as a
function in this package, that function may be deprecated and then removed from `@doublestd/env` in a
later major version, with the changelog pointing to the built-in replacement.
