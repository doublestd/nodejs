import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { test } from "vitest";
import { z } from "zod";
// The built bundle, as users run it: importing src adds the test runner's per-export overhead.
import { streamJsonl, streamJsonlBatches } from "../dist/index.mjs";

// In memory, so the numbers measure parsing and iteration rather than the disk.
const LINES = 100_000;
const CHUNK_SIZE = 64 * 1024; // what fs.createReadStream delivers by default
const bytes = new TextEncoder().encode(
  Array.from(
    { length: LINES },
    (_, id) => `{"id":${id},"type":"click","user":"u${id % 1000}","ok":true}\n`,
  ).join(""),
);
const chunks = Array.from({ length: Math.ceil(bytes.length / CHUNK_SIZE) }, (_, index) =>
  bytes.subarray(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
);
const source = () => Readable.from(chunks, { objectMode: false });
const Record = z.object({ id: z.number(), type: z.string(), user: z.string(), ok: z.boolean() });

test(`JSONL stream (${LINES / 1000}k lines, 64 KiB chunks)`, async ({ bench }) => {
  await bench.compare(
    bench("readline + JSON.parse (baseline)", async () => {
      for await (const line of createInterface({ input: source(), crlfDelay: Infinity })) {
        if (line) JSON.parse(line);
      }
    }),
    bench("streamJsonl", async () => {
      for await (const _ of streamJsonl(source()));
    }),
    bench("streamJsonlBatches", async () => {
      for await (const _ of streamJsonlBatches(source()));
    }),
    bench("streamJsonl + zod", async () => {
      for await (const _ of streamJsonl(source(), Record));
    }),
    bench("streamJsonlBatches + zod", async () => {
      for await (const _ of streamJsonlBatches(source(), Record));
    }),
  );
});
