---
"@doublestd/json": patch
---

fix(json): return a JsonParseError for non-string input instead of throwing or coercing it, and strip JSONC trailing commas in linear time
