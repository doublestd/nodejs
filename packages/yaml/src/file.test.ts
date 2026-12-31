import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import {
  ValidationError,
  YamlParseError,
  readYaml,
  readYamlAll,
  readYamlAllSync,
  readYamlSync,
} from "./index";

const Kind = z.object({ kind: z.string() });
let dir: string;
const file = (name: string) => join(dir, name);

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "doublestd-yaml-"));
  await writeFile(file("one.yaml"), "\uFEFFkind: A\n");
  await writeFile(file("many.yaml"), "kind: A\n---\nkind: B\n");
  await writeFile(file("bad.yaml"), "kind: [\n");
  await writeFile(file("wrong.yaml"), "kind: 1\n");
});

afterAll(() => rm(dir, { recursive: true, force: true }));

describe("readYaml / readYamlAll and their Sync versions", () => {
  it("reads and parses files", async () => {
    expect(await readYaml(file("one.yaml"), Kind)).toEqual({ kind: "A" });
    expect(readYamlSync(file("one.yaml"))).toEqual({ kind: "A" });
    expect(await readYamlAll(file("many.yaml"), Kind)).toEqual([{ kind: "A" }, { kind: "B" }]);
    expect(readYamlAllSync(file("many.yaml"))).toEqual([{ kind: "A" }, { kind: "B" }]);
  });

  it("returns the fs error for a missing file instead of throwing", async () => {
    for (const result of [
      await readYaml(file("missing.yaml")),
      readYamlSync(file("missing.yaml")),
      await readYamlAll(file("missing.yaml"), Kind),
      readYamlAllSync(file("missing.yaml")),
    ]) {
      expect((result as NodeJS.ErrnoException).code).toBe("ENOENT");
    }
  });

  it("returns parse and validation errors", async () => {
    expect(await readYaml(file("bad.yaml"))).toBeInstanceOf(YamlParseError);
    expect(await readYaml(file("many.yaml"))).toBeInstanceOf(YamlParseError);
    expect(readYamlSync(file("wrong.yaml"), Kind)).toBeInstanceOf(ValidationError);
  });
});
