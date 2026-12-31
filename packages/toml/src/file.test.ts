import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { TomlParseError, ValidationError, readToml, readTomlSync } from "./index";

const Named = z.object({ name: z.string() });
let dir: string;
const file = (name: string) => join(dir, name);

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "doublestd-toml-"));
  await writeFile(file("ok.toml"), '﻿name = "a"\n');
  await writeFile(file("bad.toml"), "name = \n");
  await writeFile(file("wrong.toml"), "name = 1\n");
});

afterAll(() => rm(dir, { recursive: true, force: true }));

describe("readToml / readTomlSync", () => {
  it("reads and parses files", async () => {
    expect(await readToml(file("ok.toml"), Named)).toEqual({ name: "a" });
    expect(readTomlSync(file("ok.toml"))).toEqual({ name: "a" });
  });

  it("returns the fs error for a missing file instead of throwing", async () => {
    expect(((await readToml(file("missing.toml"))) as NodeJS.ErrnoException).code).toBe("ENOENT");
    expect((readTomlSync(file("missing.toml"), Named) as NodeJS.ErrnoException).code).toBe(
      "ENOENT",
    );
  });

  it("returns parse and validation errors", async () => {
    expect(await readToml(file("bad.toml"))).toBeInstanceOf(TomlParseError);
    expect(readTomlSync(file("wrong.toml"), Named)).toBeInstanceOf(ValidationError);
  });
});
