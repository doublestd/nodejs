import type { StandardSchemaV1 } from "@standard-schema/spec";
import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import { z } from "zod";
import {
  ValidationError,
  YamlParseError,
  parseYaml,
  parseYamlAll,
  parseYamlAllSync,
  parseYamlSync,
} from "./index";

const Config = z.object({ port: z.number(), hosts: z.array(z.string()) });
const asyncName: StandardSchemaV1<unknown, { name: string }> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: async (value) =>
      typeof (value as { name?: unknown })?.name === "string"
        ? { value: value as { name: string } }
        : { issues: [{ message: "no name" }] },
  },
};
const aliasBomb = [
  "a: &a [x, x, x, x, x, x, x, x, x, x]",
  "b: &b [*a, *a, *a, *a, *a, *a, *a, *a, *a, *a]",
  "c: &c [*b, *b, *b, *b, *b, *b, *b, *b, *b, *b]",
  "d: &d [*c, *c, *c, *c, *c, *c, *c, *c, *c, *c]",
  "e: [*d, *d, *d, *d, *d, *d, *d, *d, *d, *d]",
].join("\n");

afterEach(() => vi.restoreAllMocks());

describe("parseYaml", () => {
  it("parses a document", async () => {
    expect(await parseYaml("port: 80\nhosts: [a, b]\n")).toEqual({ port: 80, hosts: ["a", "b"] });
    expect(parseYamlSync("- 1\n- two\n- true\n- null")).toEqual([1, "two", true, null]);
  });

  it("returns unknown by default and the type argument when given", async () => {
    expectTypeOf(await parseYaml("a: 1")).toEqualTypeOf<unknown>();
    expectTypeOf(parseYamlSync<any>("a: 1")).toBeAny();
    expectTypeOf(parseYamlSync<{ a: number }>("a: 1")).toEqualTypeOf<
      { a: number } | YamlParseError
    >();
  });

  it("validates with a schema", async () => {
    const config = await parseYaml("port: 80\nhosts: [a]", Config);
    expectTypeOf(config).toEqualTypeOf<z.infer<typeof Config> | YamlParseError | ValidationError>();
    expect(config).toEqual({ port: 80, hosts: ["a"] });
    expect(await parseYaml("port: eighty\nhosts: []", Config)).toBeInstanceOf(ValidationError);
    expect(parseYamlSync("port: 80\nhosts: [1]", Config)).toBeInstanceOf(ValidationError);
  });

  it("reads an empty input as null and ignores a leading BOM", async () => {
    expect(await parseYaml("")).toBeNull();
    expect(await parseYaml("# only a comment\n")).toBeNull();
    expect(await parseYaml("\uFEFFa: 1")).toEqual({ a: 1 });
  });

  it("keeps dates as strings and doesn't apply merge keys (YAML 1.2 core)", async () => {
    expect(await parseYaml("d: 2024-01-01")).toEqual({ d: "2024-01-01" });
    expect(await parseYaml("b: &b {x: 1}\nc:\n  <<: *b")).toEqual({
      b: { x: 1 },
      c: { "<<": { x: 1 } },
    });
  });
});

describe("invalid YAML", () => {
  it.each([
    ["a: [1, 2\nb: 3", 2],
    ["a: 1\na: 2", 2],
    ["a:\n\t- tab", 2],
    ['a: "unterminated', 1],
    ["key: value\n  bad: indent", 1],
  ])("returns a YamlParseError with its line for %j", async (text, line) => {
    const error = (await parseYaml(text)) as YamlParseError;
    expect(error).toBeInstanceOf(YamlParseError);
    expect(error.line).toBe(line);
    expect(error.column).toBeTypeOf("number");
    expect(error.cause).toBeInstanceOf(Error);
  });

  it("refuses more than one document in parseYaml", async () => {
    const error = await parseYaml("a: 1\n---\nb: 2");
    expect(error).toBeInstanceOf(YamlParseError);
    expect((error as YamlParseError).message).toMatch(/parseYamlAll/);
  });

  it("stops an alias expansion attack instead of exhausting memory", async () => {
    const error = await parseYaml(aliasBomb);
    expect(error).toBeInstanceOf(YamlParseError);
    expect((error as YamlParseError).message).toMatch(/alias/i);
  });

  it("does not run or print anything for unknown tags", async () => {
    const warn = vi.spyOn(process, "emitWarning");
    expect(await parseYaml('a: !!js/function "return 1"')).toEqual({ a: "return 1" });
    // An unresolved tag leaves the scalar as a string.
    expect(await parseYaml("a: !custom 1")).toEqual({ a: "1" });
    expect(warn).not.toHaveBeenCalled();
  });

  it("does not pollute Object.prototype through __proto__", async () => {
    const value = (await parseYaml("__proto__: {polluted: true}")) as Record<string, unknown>;
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it.each([null, undefined, 1, {}, Buffer.from("a: 1")])(
    "rejects non-string input %j without throwing",
    async (input) => {
      const text = input as unknown as string;
      expect(await parseYaml(text)).toBeInstanceOf(YamlParseError);
      expect(parseYamlSync(text)).toBeInstanceOf(YamlParseError);
      expect(await parseYamlAll(text, Config)).toBeInstanceOf(YamlParseError);
    },
  );

  it("throws a TypeError for an async schema in the sync parsers", () => {
    expect(() => parseYamlSync("name: a", asyncName)).toThrow(TypeError);
    expect(() => parseYamlAllSync("name: a", asyncName)).toThrow(TypeError);
    expect(parseYamlSync("[", asyncName)).toBeInstanceOf(YamlParseError);
  });
});

describe("parseYamlAll", () => {
  it("parses every document of a stream", async () => {
    const text = "kind: A\n---\nkind: B\n...\n---\n- 1\n";
    expect(await parseYamlAll(text)).toEqual([{ kind: "A" }, { kind: "B" }, [1]]);
    expect(parseYamlAllSync("")).toEqual([]);
  });

  it("returns the first broken document's error", async () => {
    const error = (await parseYamlAll("a: 1\n---\nb: [\n")) as YamlParseError;
    expect(error).toBeInstanceOf(YamlParseError);
    expect(error.line).toBeGreaterThanOrEqual(3);
  });

  it("validates every document and prefixes issue paths with its index", async () => {
    const Kind = z.object({ kind: z.string() });
    expect(await parseYamlAll("kind: A\n---\nkind: B", Kind)).toEqual([
      { kind: "A" },
      { kind: "B" },
    ]);
    const error = (await parseYamlAll("kind: A\n---\nkind: 1\n---\n{}", Kind)) as ValidationError;
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.issues.map((issue) => issue.path?.[0])).toEqual([1, 2]);
  });

  it("awaits async schemas", async () => {
    expect(await parseYamlAll("name: a\n---\nname: b", asyncName)).toEqual([
      { name: "a" },
      { name: "b" },
    ]);
    expect(await parseYamlAll("name: a\n---\n1", asyncName)).toBeInstanceOf(ValidationError);
  });
});
