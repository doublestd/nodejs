import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import {
  JsonParseError,
  ValidationError,
  readJson,
  readJsonSync,
  readJsonc,
  readJsoncSync,
  readJsonl,
  readJsonlSync,
} from "./index";

const User = z.object({ name: z.string() });
let dir: string;
const file = (name: string) => join(dir, name);

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "doublestd-json-"));
  await writeFile(file("user.json"), '﻿{"name":"a"}');
  await writeFile(file("bad.json"), "{");
  await writeFile(file("config.jsonc"), '{ "name": "a", // c\n}');
  await writeFile(file("rows.jsonl"), '{"name":"a"}\n{"name":"b"}\n');
  await writeFile(file("bad-row.jsonl"), '{"name":"a"}\n{"name":2}\n');
});

afterAll(() => rm(dir, { recursive: true, force: true }));

describe("readJson / readJsonc / readJsonl", () => {
  it("reads and parses files", async () => {
    expect(await readJson(file("user.json"))).toEqual({ name: "a" });
    expect(await readJsonc(file("config.jsonc"), User)).toEqual({ name: "a" });
    expect(await readJsonl(file("rows.jsonl"), User)).toEqual([{ name: "a" }, { name: "b" }]);
  });

  it("returns the fs error for a missing file instead of throwing", async () => {
    for (const read of [readJson, readJsonc, readJsonl]) {
      const error = (await read(file("missing"))) as NodeJS.ErrnoException;
      expect(error).toBeInstanceOf(Error);
      expect(error.code).toBe("ENOENT");
    }
    const withSchema = (await readJson(file("missing"), User)) as NodeJS.ErrnoException;
    expect(withSchema.code).toBe("ENOENT");
  });

  it("returns the fs error for a directory", async () => {
    expect(((await readJson(dir)) as NodeJS.ErrnoException).code).toBe("EISDIR");
  });

  it("returns parse and validation errors", async () => {
    expect(await readJson(file("bad.json"))).toBeInstanceOf(JsonParseError);
    expect(await readJson(file("config.jsonc"))).toBeInstanceOf(JsonParseError);
    expect(await readJsonl(file("bad-row.jsonl"), User)).toBeInstanceOf(ValidationError);
  });
});

describe("readJsonSync / readJsoncSync / readJsonlSync", () => {
  it("reads and parses files synchronously", () => {
    expect(readJsonSync(file("user.json"))).toEqual({ name: "a" });
    expect(readJsoncSync(file("config.jsonc"), User)).toEqual({ name: "a" });
    expect(readJsonlSync(file("rows.jsonl"), User)).toEqual([{ name: "a" }, { name: "b" }]);
  });

  it("returns fs, parse and validation errors", () => {
    for (const read of [readJsonSync, readJsoncSync, readJsonlSync]) {
      expect((read(file("missing")) as NodeJS.ErrnoException).code).toBe("ENOENT");
    }
    expect((readJsonSync(dir) as NodeJS.ErrnoException).code).toBe("EISDIR");
    expect(readJsonSync(file("bad.json"))).toBeInstanceOf(JsonParseError);
    expect(readJsonlSync(file("bad-row.jsonl"), User)).toBeInstanceOf(ValidationError);
  });
});
