# @doublestd/json

## 0.1.1

### Patch Changes

- c67d867: docs: add deprecation notice for functions if Node.js adds official APIs

## 0.1.0

### Minor Changes

- 2797af6: feat(json): add JSON, JSONC and JSONL parsers with optional Standard Schema validation and a type argument for unchecked results
- 2902bda: feat(json): make parsers async by default with Sync versions, and add readJson, readJsonc, readJsonl, streamJsonl, streamJsonlFile and their batching versions

### Patch Changes

- 87694b8: chore: add license, homepage, bugs, keywords, sideEffects and publishConfig to package.json
- 57cca73: chore: include the LICENSE file in every package
- b74a3d5: fix(json): return a JsonParseError for non-string input instead of throwing or coercing it, and strip JSONC trailing commas in linear time
- 57cca73: fix(json): ignore a leading BOM, as kept by readFile(path, "utf8")
