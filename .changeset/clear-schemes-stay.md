---
"@doublestd/fetch": minor
---

feat(fetch): return a ProtocolError for any URL that isn't http(s), such as the data: and blob: URLs Node's fetch accepts, before any DNS lookup
