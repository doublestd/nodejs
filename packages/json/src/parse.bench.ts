import { test } from "vitest";
import { z } from "zod";
// The built bundle, as users run it: importing src adds the test runner's per-export overhead.
import {
  parseJson,
  parseJsonSync,
  parseJsoncSync,
  parseJsonlSync,
  stripJsonc,
} from "../dist/index.mjs";

const records = Array.from({ length: 10_000 }, (_, id) => ({
  id,
  type: "click",
  user: `u${id % 1000}`,
  ok: true,
}));
const json = JSON.stringify(records);
const jsonc = `// header\n[\n${records.map((record) => `  ${JSON.stringify(record)}, // row`).join("\n")}\n]`;
const jsonl = records.map((record) => JSON.stringify(record)).join("\n");
// The input that once made stripJsonc quadratic: a trailing comma in every array.
const trailingCommas = `[${"[1,],".repeat(50_000)}]`;
const Records = z.array(
  z.object({ id: z.number(), type: z.string(), user: z.string(), ok: z.boolean() }),
);
const Record = Records.element;

test("JSON (10k records)", async ({ bench }) => {
  await bench.compare(
    bench("JSON.parse (baseline)", () => {
      JSON.parse(json);
    }),
    bench("parseJsonSync", () => {
      parseJsonSync(json);
    }),
    bench("parseJson", async () => {
      await parseJson(json);
    }),
    bench("parseJsonSync + zod", () => {
      parseJsonSync(json, Records);
    }),
  );
});

test("JSONC (10k records)", async ({ bench }) => {
  await bench.compare(
    bench("parseJsoncSync", () => {
      parseJsoncSync(jsonc);
    }),
    bench("stripJsonc, 50k trailing commas", () => {
      stripJsonc(trailingCommas);
    }),
  );
});

test("JSONL (10k lines)", async ({ bench }) => {
  await bench.compare(
    bench("split + JSON.parse (baseline)", () => {
      jsonl.split("\n").map((line) => JSON.parse(line));
    }),
    bench("parseJsonlSync", () => {
      parseJsonlSync(jsonl);
    }),
    bench("parseJsonlSync + zod", () => {
      parseJsonlSync(jsonl, Record);
    }),
  );
});
