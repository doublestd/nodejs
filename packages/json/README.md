# @doublestd/json

Node.js has `JSON.parse`, but it throws on bad input, can't read JSONC (`tsconfig.json`, VS Code
settings) and can't read JSONL (logs, datasets). `@doublestd/json` fills those gaps:

- `parseJson`, `parseJsonc` and `parseJsonl` return errors as values instead of throwing them.
- JSONC: `//` and `/* */` comments and trailing commas.
- JSONL: one value per line, blank lines skipped, the failing line number on errors.
- `readJson`, `readJsonc` and `readJsonl` read a file and return `fs` errors (`ENOENT` …) as values too.
- `streamJsonl` and `streamJsonlFile` read JSONL line by line, for input too large to load at once,
  and their `*Batches` versions hand over one array per chunk for more throughput.
- A leading BOM is ignored.
- Async by default; every parser and reader has a `*Sync` version (`parseJsonSync`, `readJsonSync` …).
- Optionally validates the result with any [Standard Schema](https://standardschema.dev) library (zod, valibot, arktype, ...).

## Install

```sh
npm install @doublestd/json
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { JsonParseError, parseJson, parseJsonc, parseJsonl } from "@doublestd/json";

const value = await parseJson(text);
if (value instanceof JsonParseError) return;

const config = await parseJsonc('{ "strict": true, // comment\n }'); // { strict: true }

const rows = await parseJsonl('{"id":1}\n{"id":2}\n'); // [{ id: 1 }, { id: 2 }]
if (rows instanceof JsonParseError) console.error(`line ${rows.line}: ${rows.message}`);
```

Results are `unknown` by default. Pass a type argument to get `JSON.parse`'s unchecked typing, or
to assert a type without validating it:

```ts
const loose = await parseJson<any>(text); // any | JsonParseError, which is just any
if (loose instanceof JsonParseError) return; // still narrows
loose.whatever; // any

const config = await parseJsonc<{ strict: boolean }>(text); // not checked at runtime
```

### Sync versions

Every parser and file reader has a synchronous twin with a `Sync` suffix, like `readFileSync`.
They return the same values, just not wrapped in a `Promise`:

```ts
import { JsonParseError, parseJsonSync, readJsoncSync } from "@doublestd/json";

const value = parseJsonSync<any>(text); // any, like JSON.parse
const tsconfig = readJsoncSync("tsconfig.json", schema);
```

A schema with async checks (such as zod's async `refine`) can't be run synchronously: the `Sync`
versions throw a `TypeError` for it. Use the async version there.

### Validating

Pass a Standard Schema as the second argument. The parser then resolves to the schema's output
type, a `JsonParseError` or a `ValidationError`.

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

### Reading files

```ts
import { readJsonc } from "@doublestd/json";

const tsconfig = await readJsonc("tsconfig.json", schema);
if (tsconfig instanceof Error) return; // NodeJS.ErrnoException | JsonParseError | ValidationError
```

### Streaming JSONL

`streamJsonl` takes anything async-iterable that yields strings or bytes: `fs.createReadStream`,
`process.stdin`, a web `ReadableStream` such as `response.body`. A bad line yields an error with its
`line` and the stream goes on, so you decide whether to skip it or stop.

```ts
import { createReadStream } from "node:fs";
import { streamJsonl } from "@doublestd/json";

for await (const event of streamJsonl(createReadStream("events.jsonl"), schema)) {
  if (event instanceof Error) {
    console.warn(`line ${event.line}: ${event.message}`); // JsonParseError | ValidationError
    continue;
  }
  event.type; // the schema's output type
}
```

An error from the source itself, such as a failed read, is thrown out of the loop as with any
`for await`.

For a file, `streamJsonlFile(path, schema?)` opens it with `fs.createReadStream` on the first read,
closes it when the loop ends or breaks, and yields a failed open or read (`ENOENT` …) as the last
item instead of throwing it:

```ts
for await (const event of streamJsonlFile("events.jsonl", schema)) {
  if (event instanceof Error) {
    if (!("line" in event)) throw event; // the file couldn't be read
    continue; // a bad line
  }
  event.type;
}
```

#### Batches

`streamJsonlBatches` and `streamJsonlFileBatches` take the same arguments but yield arrays: every
complete line of each chunk the source delivers. Handing over one array per chunk instead of one
value per line skips most of the async overhead, and reads large files about 30% faster than
`streamJsonl` (faster than `readline` with `JSON.parse`). Records with an async schema are validated
concurrently within a batch.

````ts
import { streamJsonlFileBatches } from "@doublestd/json";

for await (const batch of streamJsonlFileBatches("events.jsonl", schema)) {
  for (const event of batch) {
    if (event instanceof Error) continue; // JsonParseError | ValidationError | ErrnoException
    event.type;
  }
}
``` Lines have no length limit, so only stream input whose size you trust.

## API

Each async function below has a `Sync` version (`parseJsonSync`, `readJsonSync` …) that returns the
same types without the `Promise`, and throws a `TypeError` for an async schema.

| Function                          | Without a schema (`T` defaults to `unknown`)       | With a schema                                                              |
| --------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------- |
| `parseJson<T>(text, schema?)`     | `Promise<T \| JsonParseError>`                     | `Promise<Output \| JsonParseError \| ValidationError>`                     |
| `parseJsonc<T>(text, schema?)`    | `Promise<T \| JsonParseError>`                     | `Promise<Output \| JsonParseError \| ValidationError>`                     |
| `parseJsonl<T>(text, schema?)`    | `Promise<T[] \| JsonParseError>`                   | `Promise<Output[] \| JsonParseError \| ValidationError>`                   |
| `readJson<T>(path, schema?)`      | `Promise<T \| JsonParseError \| ErrnoException>`   | `Promise<Output \| JsonParseError \| ValidationError \| ErrnoException>`   |
| `readJsonc<T>(path, schema?)`     | `Promise<T \| JsonParseError \| ErrnoException>`   | `Promise<Output \| JsonParseError \| ValidationError \| ErrnoException>`   |
| `readJsonl<T>(path, schema?)`     | `Promise<T[] \| JsonParseError \| ErrnoException>` | `Promise<Output[] \| JsonParseError \| ValidationError \| ErrnoException>` |
| `streamJsonl<T>(source, schema?)` | `AsyncGenerator<T \| JsonParseError>`              | `AsyncGenerator<Output \| JsonParseError \| ValidationError>`              |
| `streamJsonlFile<T>(path, schema?)` | `AsyncGenerator<T \| JsonParseError \| ErrnoException>` | `AsyncGenerator<Output \| JsonParseError \| ValidationError \| ErrnoException>` |
| `streamJsonlBatches<T>(source, schema?)` | `AsyncGenerator<(T \| JsonParseError)[]>` | `AsyncGenerator<(Output \| JsonParseError \| ValidationError)[]>` |
| `streamJsonlFileBatches<T>(path, schema?)` | `AsyncGenerator<(T \| JsonParseError \| ErrnoException)[]>` | `AsyncGenerator<(Output \| JsonParseError \| ValidationError \| ErrnoException)[]>` |

The `stream*` functions have no `Sync` version.

| Error             | When                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `JsonParseError`  | The text isn't valid JSON, JSONC or JSONL. For JSONL, `line` is the 1-based failing line.                                                  |
| `ValidationError` | A schema is set and the value doesn't match it. `issues` holds the Standard Schema issues. From `streamJsonl`, `line` is the failing line. |

### Helpers

- `stripJsonc(text)`: turns JSONC into plain JSON, or returns a `JsonParseError` for an unterminated block comment. Comments become spaces, so error positions still match the original text.
````
