# @doublestd/fetch

## 0.2.0

### Minor Changes

- 46ca15c: feat(fetch): return a ProtocolError for any URL that isn't http(s), such as the data: and blob: URLs Node's fetch accepts, before any DNS lookup

### Patch Changes

- a827001: docs: update README to clarify safeFetch URL restrictions and ProtocolError handling
- c67d867: docs: add deprecation notice for functions if Node.js adds official APIs

## 0.1.0

### Minor Changes

- b1d09d9: feat(fetch): implement safeFetch for SSRF protection and response validation

### Patch Changes

- 87694b8: chore: add license, homepage, bugs, keywords, sideEffects and publishConfig to package.json
- 57cca73: chore: include the LICENSE file in every package
