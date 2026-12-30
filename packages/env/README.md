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

## Install

```sh
npm install @doublestd/env
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { ValidationError, parseEnv } from "@doublestd/env";
import { z } from "zod";

process.loadEnvFile(); // optional: reads .env into process.env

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

To validate something other than `process.env`, pass it as the second argument:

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

### `parseEnvOrThrow(schema, source?)`

Same parameters as `parseEnv`. Returns a `Promise` of the schema's output, and rejects with the
`ValidationError` when the variables don't match.

| Error             | When                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `ValidationError` | The variables don't match the schema. `issues` holds the Standard Schema issues; `message` lists them as `NAME: message`. |

Each issue's text comes from your schema library, and some libraries include the received value in
their default messages (valibot, arktype). zod's defaults don't. If a variable holds a secret, check
your library's messages or give that field a custom one before logging `message`.
