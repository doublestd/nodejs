---
doublestd: minor
---

feat(doublestd): add a root export that holds each package as a namespace (`import { fetch, json } from "doublestd"`), so tools that load the package root, such as bundlephobia, can resolve it
