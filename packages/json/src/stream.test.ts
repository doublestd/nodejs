import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  JsonParseError,
  ValidationError,
  streamJsonl,
  streamJsonlBatches,
  streamJsonlFile,
  streamJsonlFileBatches,
} from "./index";

const User = z.object({ name: z.string() });

async function collect<T>(iterable: AsyncIterable<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of iterable) items.push(item);
  return items;
}

describe("streamJsonl", () => {
  it("yields one value per line across arbitrary chunk boundaries", async () => {
    const chunks = ['{"a"', ":1}\n[2", "]\r\n\n", '"x"'];
    expect(await collect(streamJsonl(Readable.from(chunks)))).toEqual([{ a: 1 }, [2], "x"]);
  });

  it("decodes multi-byte characters split between byte chunks", async () => {
    const bytes = new TextEncoder().encode('"日本"\n"語"\n');
    const chunks = Array.from(bytes, (byte) => Uint8Array.of(byte));
    expect(await collect(streamJsonl(Readable.from(chunks)))).toEqual(["日本", "語"]);
  });

  it("accepts a web ReadableStream", async () => {
    const stream = new Blob(["1\n2"]).stream();
    expect(await collect(streamJsonl(stream))).toEqual([1, 2]);
  });

  it("skips a leading BOM in strings and bytes", async () => {
    expect(await collect(streamJsonl(Readable.from(["﻿1\n2"])))).toEqual([1, 2]);
    const bytes = new TextEncoder().encode("﻿1\n2");
    expect(await collect(streamJsonl(Readable.from([bytes])))).toEqual([1, 2]);
  });

  it("rejects a BOM after the first line", async () => {
    const [, second] = await collect(streamJsonl(Readable.from(["1\n﻿2"])));
    expect(second).toBeInstanceOf(JsonParseError);
  });

  it("yields errors with their line and keeps going", async () => {
    const items = await collect(streamJsonl(Readable.from(["1\n\n{\n2 3\n4"])));
    expect(items[0]).toBe(1);
    expect((items[1] as JsonParseError).line).toBe(3);
    expect((items[2] as JsonParseError).line).toBe(4);
    expect(items[3]).toBe(4);
  });

  it("validates each record", async () => {
    const items = await collect(
      streamJsonl(Readable.from(['{"name":"a"}\n{"name":1}\nnope\n']), User),
    );
    expect(items[0]).toEqual({ name: "a" });
    expect(items[1]).toBeInstanceOf(ValidationError);
    expect((items[1] as ValidationError).line).toBe(2);
    expect((items[1] as ValidationError).issues[0]?.path).toEqual(["name"]);
    expect(items[2]).toBeInstanceOf(JsonParseError);
  });

  it("yields nothing for empty or blank input", async () => {
    expect(await collect(streamJsonl(Readable.from([])))).toEqual([]);
    expect(await collect(streamJsonl(Readable.from(["\n \n\r\n"])))).toEqual([]);
  });

  it("stops reading when the consumer breaks", async () => {
    let pulled = 0;
    async function* source() {
      for (let i = 0; i < 1000; i++) {
        pulled++;
        yield `${i}\n`;
      }
    }
    for await (const value of streamJsonl(source())) if (value === 2) break;
    expect(pulled).toBe(3);
  });

  it("passes the error from the source through", async () => {
    async function* failing() {
      yield "1\n";
      throw new Error("disk gone");
    }
    await expect(collect(streamJsonl(failing()))).rejects.toThrow("disk gone");
  });
});

describe("streamJsonlFile", () => {
  it("streams a file and yields fs errors as the last item", async () => {
    const dir = await mkdtemp(join(tmpdir(), "doublestd-stream-"));
    try {
      const file = join(dir, "rows.jsonl");
      await writeFile(file, '\uFEFF{"name":"a"}\n{"name":1}\n');
      const items = await collect(streamJsonlFile(file, User));
      expect(items[0]).toEqual({ name: "a" });
      expect((items[1] as ValidationError).line).toBe(2);

      const missing = await collect(streamJsonlFile(join(dir, "missing")));
      expect(missing).toHaveLength(1);
      expect((missing[0] as NodeJS.ErrnoException).code).toBe("ENOENT");

      const directory = await collect(streamJsonlFile(dir));
      expect((directory[0] as NodeJS.ErrnoException).code).toBe("EISDIR");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("does not open the file until it is read", async () => {
    const iterator = streamJsonlFile(join(tmpdir(), "doublestd-never-created.jsonl"));
    await iterator.return(undefined);
    expect(await iterator.next()).toEqual({ done: true, value: undefined });
  });

  it("awaits async schemas line by line", async () => {
    const AsyncUser = z.object({ name: z.string().refine(async (name) => name !== "bad") });
    const items = await collect(
      streamJsonl(Readable.from(['{"name":"ok"}\n{"name":"bad"}\n']), AsyncUser),
    );
    expect(items[0]).toEqual({ name: "ok" });
    expect((items[1] as ValidationError).line).toBe(2);
  });
});

describe("streamJsonlBatches", () => {
  it("yields every complete line of a chunk as one array", async () => {
    const batches = await collect(streamJsonlBatches(Readable.from(["1\n2\n3", "\n\n", "4\n5"])));
    expect(batches).toEqual([[1, 2], [3], [4], [5]]);
  });

  it("skips chunks with no complete line, and blank-only batches", async () => {
    const batches = await collect(
      streamJsonlBatches(Readable.from(['{"a"', ":1}", "\n \n", "\n"])),
    );
    expect(batches).toEqual([[{ a: 1 }]]);
  });

  it("keeps errors in place with their line", async () => {
    const [batch] = await collect(streamJsonlBatches(Readable.from(['1\n{\n{"name":1}\n']), User));
    expect(batch?.map((item) => (item instanceof Error ? item.constructor.name : item))).toEqual([
      "ValidationError",
      "JsonParseError",
      "ValidationError",
    ]);
    expect((batch![1] as JsonParseError).line).toBe(2);
  });

  it("settles async validation for the whole batch", async () => {
    const AsyncUser = z.object({ name: z.string().refine(async (name) => name !== "bad") });
    const [batch] = await collect(
      streamJsonlBatches(Readable.from(['{"name":"ok"}\n{"name":"bad"}\n']), AsyncUser),
    );
    expect(batch?.[0]).toEqual({ name: "ok" });
    expect((batch![1] as ValidationError).line).toBe(2);
  });

  it("closes the source when the consumer breaks", async () => {
    let closed = false;
    async function* source() {
      try {
        for (let i = 0; ; i++) yield `${i}\n`;
      } finally {
        closed = true;
      }
    }
    for await (const batch of streamJsonlBatches(source())) if (batch[0] === 2) break;
    expect(closed).toBe(true);
  });

  it("throws source errors, while the file version yields them as a last batch", async () => {
    async function* failing() {
      yield "1\n";
      throw new Error("disk gone");
    }
    await expect(collect(streamJsonlBatches(failing()))).rejects.toThrow("disk gone");
    const batches = await collect(
      streamJsonlFileBatches(join(tmpdir(), "doublestd-missing.jsonl")),
    );
    expect(batches).toHaveLength(1);
    expect((batches[0]![0] as NodeJS.ErrnoException).code).toBe("ENOENT");
  });

  it("does not mistake an error thrown into the loop for a source error", async () => {
    const iterator = streamJsonlFileBatches(join(tmpdir(), "doublestd-missing.jsonl"));
    await expect(iterator.throw(new Error("from consumer"))).rejects.toThrow("from consumer");
  });
});
