import type { UserConfig } from "tsdown";

/** Build options shared by every package. Each `packages/<name>/tsdown.config.ts` adds its entry. */
export const baseConfig = {
  format: ["esm", "cjs"],
  platform: "node",
  dts: true,
} satisfies UserConfig;
