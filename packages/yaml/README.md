# @doublestd/yaml

Node.js has no YAML parser at all. `@doublestd/yaml` parses YAML (config files, CI workflows,
Kubernetes manifests) and returns errors as values instead of throwing them:

- `parseYaml` parses one document; `parseYamlAll` parses a stream of documents separated by `---`.
- `readYaml` and `readYamlAll` read a file and return `fs` errors (`ENOENT` …) as values too.
- `YamlParseError` carries the 1-based `line` and `column` of the problem.
- Async by default; every parser and reader has a `*Sync` version (`parseYamlSync`, `readYamlSync` …).
- Optionally validates the result with any [Standard Schema](https://standardschema.dev) library (zod, valibot, arktype, ...).

Parsing is done by the [`yaml`](https://www.npmjs.com/package/yaml) package (no dependencies of its
own), with safe settings: YAML 1.2's core schema, so no custom tags run and dates stay strings, and
alias expansion capped so a "billion laughs" document returns an error instead of exhausting memory.

## Install

```sh
npm install @doublestd/yaml
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { YamlParseError, parseYaml, parseYamlAll } from "@doublestd/yaml";

const config = await parseYaml(text);
if (config instanceof YamlParseError) {
  console.error(`line ${config.line}: ${config.message}`);
  return;
}

const resources = await parseYamlAll("kind: Service\n---\nkind: Deployment\n");
// [{ kind: "Service" }, { kind: "Deployment" }]
```

Results are `unknown` by default. Pass a type argument to get unchecked typing, like `JSON.parse`:

```ts
const loose = await parseYaml<any>(text); // any
const config = await parseYaml<{ port: number }>(text); // not checked at runtime
```

### Validating

Pass a Standard Schema as the second argument. The parser then resolves to the schema's output
type, a `YamlParseError` or a `ValidationError`.

```ts
import { ValidationError, readYaml } from "@doublestd/yaml";
import { z } from "zod";

const config = await readYaml("config.yaml", z.object({ port: z.number() }));
if (config instanceof ValidationError) {
  console.error(config.issues); // Standard Schema issues
  return;
}
if (config instanceof Error) return; // YamlParseError or an fs error

config.port; // number
```

With `parseYamlAll` and `readYamlAll`, every document is validated and the issues of all failing
documents are collected into one `ValidationError`; each issue's `path` starts with the document's
index.

### Sync versions

Every parser and reader has a synchronous twin with a `Sync` suffix. A schema with async checks
can't run synchronously: the `Sync` versions throw a `TypeError` for it.

## What counts as an error

| Input                                  | Result                                    |
| -------------------------------------- | ----------------------------------------- |
| Invalid syntax, bad indentation        | `YamlParseError` with `line` and `column` |
| Duplicate keys in a mapping            | `YamlParseError`                          |
| More than one document in `parseYaml`  | `YamlParseError` (use `parseYamlAll`)     |
| Alias expansion past 100 aliases       | `YamlParseError`                          |
| A non-string input                     | `YamlParseError`                          |
| An empty input                         | `null` (`[]` from `parseYamlAll`)         |
| An unknown tag such as `!!js/function` | Ignored: the plain value, nothing is run  |

`<<` merge keys aren't applied (they aren't part of YAML 1.2), and `__proto__` is an ordinary key:
it never changes an object's prototype.

## API

| Function                                                               | Returns                                                 |
| ---------------------------------------------------------------------- | ------------------------------------------------------- |
| `parseYaml(text, schema?)`                                             | `Promise<value \| YamlParseError \| ValidationError>`   |
| `parseYamlAll(text, schema?)`                                          | `Promise<value[] \| YamlParseError \| ValidationError>` |
| `readYaml(path, schema?)`                                              | as `parseYaml`, or the `fs` error                       |
| `readYamlAll(path, schema?)`                                           | as `parseYamlAll`, or the `fs` error                    |
| `parseYamlSync`, `parseYamlAllSync`, `readYamlSync`, `readYamlAllSync` | the same, without the `Promise`                         |

## If Node.js adds it

doublestd fills gaps in Node.js. If Node.js ships an official API that does the same job as a
function in this package, that function may be deprecated and then removed from `@doublestd/yaml` in a
later major version, with the changelog pointing to the built-in replacement.

## Respect

- [yaml](https://www.npmjs.com/package/yaml)

## License

[MIT](https://github.com/doublestd/nodejs/blob/main/LICENSE)
