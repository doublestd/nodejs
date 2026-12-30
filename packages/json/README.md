# @doublestd/json

Node.js has `JSON.parse`, but it throws on bad input, can't read JSONC (`tsconfig.json`, VS Code
settings) and can't read JSONL (logs, datasets). `@doublestd/json` fills those gaps:

- `parseJson`, `parseJsonc` and `parseJsonl` return errors as values instead of throwing them.
- JSONC: `//` and `/* */` comments and trailing commas.
- JSONL: one value per line, blank lines skipped, the failing line number on errors.
- Optionally validates the result with any [Standard Schema](https://standardschema.dev) library (zod, valibot, arktype, ...).

## Install

```sh
npm install @doublestd/json
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { JsonParseError, parseJson, parseJsonc, parseJsonl } from "@doublestd/json";

const value = parseJson(text);
if (value instanceof JsonParseError) return;

const config = parseJsonc('{ "strict": true, // comment\n }'); // { strict: true }

const rows = parseJsonl('{"id":1}\n{"id":2}\n'); // [{ id: 1 }, { id: 2 }]
if (rows instanceof JsonParseError) console.error(`line ${rows.line}: ${rows.message}`);
```

Results are `unknown` by default. Pass a type argument to get `JSON.parse`'s unchecked typing, or
to assert a type without validating it:

```ts
const loose = parseJson<any>(text); // any | JsonParseError, which is just any
if (loose instanceof JsonParseError) return; // still narrows
loose.whatever; // any

const config = parseJsonc<{ strict: boolean }>(text); // not checked at runtime
```

### Validating

Pass a Standard Schema as the second argument. The parser then returns a `Promise` of the
schema's output type, a `JsonParseError` or a `ValidationError`.

```ts
import { ValidationError, parseJsonl } from "@doublestd/json";
import { z } from "zod";

const events = await parseJsonl(text, z.object({ type: z.string() }));
if (events instanceof ValidationError) {
  console.error(events.issues); // Standard Schema issues, path starts with the record index
  return;
}
if (events instanceof Error) return; // JsonParseError

events[0]?.type; // string
```

For JSONL, every record is validated and the issues of all failing records are collected into one
`ValidationError`.

## API

| Function                       | Returns without a schema (`T` defaults to `unknown`) | Returns with a schema                                    |
| ------------------------------ | ---------------------------------------------------- | -------------------------------------------------------- |
| `parseJson<T>(text, schema?)`  | `T \| JsonParseError`                                | `Promise<Output \| JsonParseError \| ValidationError>`   |
| `parseJsonc<T>(text, schema?)` | `T \| JsonParseError`                                | `Promise<Output \| JsonParseError \| ValidationError>`   |
| `parseJsonl<T>(text, schema?)` | `T[] \| JsonParseError`                              | `Promise<Output[] \| JsonParseError \| ValidationError>` |

| Error             | When                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------ |
| `JsonParseError`  | The text isn't valid JSON, JSONC or JSONL. For JSONL, `line` is the 1-based failing line.  |
| `ValidationError` | A schema is set and the value doesn't match it. `issues` holds the Standard Schema issues. |

### Helpers

- `stripJsonc(text)`: turns JSONC into plain JSON, or returns a `JsonParseError` for an unterminated block comment. Comments become spaces, so error positions still match the original text.
