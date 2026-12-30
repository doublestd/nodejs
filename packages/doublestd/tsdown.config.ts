import { defineConfig } from "tsdown";

// One entry per subpath: src/fetch.ts builds dist/fetch.{mjs,cjs,d.mts,d.cts}.
export default defineConfig({
  entry: "src/*.ts",
  format: ["esm", "cjs"],
  platform: "node",
  dts: true,
});
