import { defineConfig } from "tsdown";
import { baseConfig } from "../../tsdown.config.base.ts";

// One entry per subpath: src/fetch.ts builds dist/fetch.{mjs,cjs,d.mts,d.cts}.
export default defineConfig({ ...baseConfig, entry: "src/*.ts" });
