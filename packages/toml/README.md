# @doublestd/toml

Node.js has no TOML parser. `@doublestd/toml` parses TOML (`Cargo.toml`, `pyproject.toml`, app
config) and returns errors as values instead of throwing them:

- `parseToml` parses a document; `readToml` reads a file and returns `fs` errors (`ENOENT` …) as values too.
- `TomlParseError` carries the 1-based `line` and `column` of the problem.
- Async by default; each has a `*Sync` version (`parseTomlSync`, `readTomlSync`).
- Optionally validates the result with any [Standard Schema](https://standardschema.dev) library (zod, valibot, arktype, ...).

Parsing is done by [`smol-toml`](https://www.npmjs.com/package/smol-toml) (TOML 1.0, no
dependencies of its own).

## Install

```sh
npm install @doublestd/toml
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { TomlParseError, parseToml } from "@doublestd/toml";

const manifest = await parseToml(text);
if (manifest instanceof TomlParseError) {
  console.error(`line ${manifest.line}: ${manifest.message}`);
  return;
}
manifest; // TomlTable, i.e. Record<string, unknown>
```

A TOML document is always a table, so the result is a `TomlTable` by default. Pass a type argument
for unchecked typing:

```ts
const loose = await parseToml<any>(text); // any
```

### Validating

Pass a Standard Schema as the second argument. The parser then resolves to the schema's output
type, a `TomlParseError` or a `ValidationError`.

```ts
import { ValidationError, readToml } from "@doublestd/toml";
import { z } from "zod";

const cargo = await readToml("Cargo.toml", z.object({ package: z.object({ name: z.string() }) }));
if (cargo instanceof ValidationError) {
  console.error(cargo.issues); // Standard Schema issues
  return;
}
if (cargo instanceof Error) return; // TomlParseError or an fs error

cargo.package.name; // string
```

### Sync versions

`parseTomlSync` and `readTomlSync` return the same values without a `Promise`. A schema with async
checks can't run synchronously: they throw a `TypeError` for it.

## Values

- Dates and times become `TomlDate`, a `Date` subclass that also remembers whether the value was a
  local date, a local time or a date-time. Validate them with `z.date()` or `z.instanceof(Date)`.
- Tables are objects without a prototype. `__proto__` is an ordinary key.
- An integer that doesn't fit a JavaScript number exactly (past `Number.MAX_SAFE_INTEGER`) is a
  `TomlParseError`, not a silently rounded value.

## What counts as an error

| Input                                         | Result                                    |
| --------------------------------------------- | ----------------------------------------- |
| Invalid syntax                                | `TomlParseError` with `line` and `column` |
| A key or table defined twice                  | `TomlParseError`                          |
| An integer too large to represent exactly     | `TomlParseError`                          |
| Arrays or inline tables nested over 1000 deep | `TomlParseError`                          |
| A non-string input                            | `TomlParseError`                          |
| An empty input                                | `{}`                                      |

## API

| Function                        | Returns                                               |
| ------------------------------- | ----------------------------------------------------- |
| `parseToml(text, schema?)`      | `Promise<table \| TomlParseError \| ValidationError>` |
| `readToml(path, schema?)`       | as `parseToml`, or the `fs` error                     |
| `parseTomlSync`, `readTomlSync` | the same, without the `Promise`                       |

## If Node.js adds it

doublestd fills gaps in Node.js. If Node.js ships an official API that does the same job as a
function in this package, that function may be deprecated and then removed from `@doublestd/toml` in a
later major version, with the changelog pointing to the built-in replacement.

## Respect

- [smol-toml](https://www.npmjs.com/package/smol-toml)

## License

[MIT](https://github.com/doublestd/nodejs/blob/main/LICENSE)
