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
`for await`. Breaking out of the loop closes the source.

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

#### Batches: `streamJsonlBatches` and `streamJsonlFileBatches`

These take the same arguments as `streamJsonl` and `streamJsonlFile`, but yield an array per chunk
the source delivers instead of one value per line. Each array holds every line that the chunk
completed, in order, parsed or as its error:

```ts
import { streamJsonlFileBatches } from "@doublestd/json";

for await (const batch of streamJsonlFileBatches("events.jsonl", schema)) {
  for (const event of batch) {
    if (event instanceof Error) continue; // JsonParseError | ValidationError | ErrnoException
    event.type;
  }
}
```

Every `for await` step costs a round of promise resolution. The per-line functions pay it once per
line; the batch functions pay it once per chunk, which is what makes them faster. With 64 KiB
chunks (the `fs.createReadStream` default), 100,000 short lines take about 70 ms with
`streamJsonl` and about 50 ms with `streamJsonlBatches`, on par with `readline` and `JSON.parse`
(`pnpm bench` in this repository).

|                               | `streamJsonl` / `streamJsonlFile` | `streamJsonlBatches` / `streamJsonlFileBatches`     |
| ----------------------------- | --------------------------------- | --------------------------------------------------- |
| Yields                        | One record (or error) per line    | An array of records (or errors) per source chunk    |
| Speed on large input          | Baseline                          | About 1.3 to 1.5 times the throughput               |
| A failed read (file versions) | Yielded as the last item          | Yielded as a last batch holding only the `fs` error |

Things to know about batches:

- **The batch size isn't fixed.** It follows the source's chunks: a 64 KiB file chunk of short lines
  gives hundreds or thousands of records, a source that yields one line at a time gives one. Don't
  rely on a size; if you need fixed-size groups (for a database insert, say), regroup the records
  yourself.
- **A batch is never empty.** A chunk that completes no line (the middle of a long line) or only
  blank lines yields nothing. A line split across chunks lands in the batch of the chunk that ends
  it.
- **Errors stay in place.** A bad line is a `JsonParseError` or `ValidationError` at its position
  in the array, with its `line`, so one bad line doesn't drop the rest of the batch.
- **The next chunk is read only when you ask for the next batch.** Backpressure works as with
  `streamJsonl`, but a slow loop over a large batch holds up reading for longer.
- **Breaking out closes the source** (for a file, its descriptor), as with `streamJsonl`.
- **Both parse a whole chunk at a time.** `streamJsonl` reads chunk by chunk underneath and hands
  the records over one by one, so memory use is the same (one chunk's records), and a `break`
  drops the rest of the chunk either way. The batch functions only skip the per-line hand-over.
- **Use the per-line functions** when the input is small or one value at a time is simpler to
  write; switch to batches when throughput matters.

#### Async schemas

With a schema that validates asynchronously, the records of a chunk are validated concurrently and
come out in order. This holds for `streamJsonl` too, since it reads chunk by chunk underneath: an
async check that calls a service can have as many calls in flight as a chunk has lines.

#### Line length

Lines have no length limit, so only stream input whose size you trust: a stream with no newline is
buffered whole.

## API

Each async function below has a `Sync` version (`parseJsonSync`, `readJsonSync` …) that returns the
same types without the `Promise`, and throws a `TypeError` for an async schema.

| Function                                   | Without a schema (`T` defaults to `unknown`)                | With a schema                                                                       |
| ------------------------------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `parseJson<T>(text, schema?)`              | `Promise<T \| JsonParseError>`                              | `Promise<Output \| JsonParseError \| ValidationError>`                              |
| `parseJsonc<T>(text, schema?)`             | `Promise<T \| JsonParseError>`                              | `Promise<Output \| JsonParseError \| ValidationError>`                              |
| `parseJsonl<T>(text, schema?)`             | `Promise<T[] \| JsonParseError>`                            | `Promise<Output[] \| JsonParseError \| ValidationError>`                            |
| `readJson<T>(path, schema?)`               | `Promise<T \| JsonParseError \| ErrnoException>`            | `Promise<Output \| JsonParseError \| ValidationError \| ErrnoException>`            |
| `readJsonc<T>(path, schema?)`              | `Promise<T \| JsonParseError \| ErrnoException>`            | `Promise<Output \| JsonParseError \| ValidationError \| ErrnoException>`            |
| `readJsonl<T>(path, schema?)`              | `Promise<T[] \| JsonParseError \| ErrnoException>`          | `Promise<Output[] \| JsonParseError \| ValidationError \| ErrnoException>`          |
| `streamJsonl<T>(source, schema?)`          | `AsyncGenerator<T \| JsonParseError>`                       | `AsyncGenerator<Output \| JsonParseError \| ValidationError>`                       |
| `streamJsonlFile<T>(path, schema?)`        | `AsyncGenerator<T \| JsonParseError \| ErrnoException>`     | `AsyncGenerator<Output \| JsonParseError \| ValidationError \| ErrnoException>`     |
| `streamJsonlBatches<T>(source, schema?)`   | `AsyncGenerator<(T \| JsonParseError)[]>`                   | `AsyncGenerator<(Output \| JsonParseError \| ValidationError)[]>`                   |
| `streamJsonlFileBatches<T>(path, schema?)` | `AsyncGenerator<(T \| JsonParseError \| ErrnoException)[]>` | `AsyncGenerator<(Output \| JsonParseError \| ValidationError \| ErrnoException)[]>` |

The `stream*` functions have no `Sync` version.

| Error             | When                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `JsonParseError`  | The text isn't valid JSON, JSONC or JSONL. For JSONL, `line` is the 1-based failing line.                                                  |
| `ValidationError` | A schema is set and the value doesn't match it. `issues` holds the Standard Schema issues. From `streamJsonl`, `line` is the failing line. |

### Helpers

- `stripJsonc(text)`: turns JSONC into plain JSON, or returns a `JsonParseError` for an unterminated block comment. Comments become spaces, so error positions still match the original text.

## If Node.js adds it

doublestd fills gaps in Node.js. If Node.js ships an official API that does the same job as a
function in this package, that function may be deprecated and then removed from `@doublestd/json` in a
later major version, with the changelog pointing to the built-in replacement.
