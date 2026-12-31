// One namespace per package, since `export *` would collide on shared names like ValidationError.
// `sideEffects: false` lets bundlers drop the namespaces a caller doesn't use.
export * as env from "@doublestd/env";
export * as error from "@doublestd/error";
export * as fetch from "@doublestd/fetch";
export * as json from "@doublestd/json";
export * as toml from "@doublestd/toml";
export * as yaml from "@doublestd/yaml";
