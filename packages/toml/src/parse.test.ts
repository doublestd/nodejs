import type { StandardSchemaV1 } from "@standard-schema/spec";
import { TomlDate } from "smol-toml";
import { describe, expect, expectTypeOf, it } from "vitest";
import { z } from "zod";
import { TomlParseError, ValidationError, parseToml, parseTomlSync, type TomlTable } from "./index";

const Manifest = z.object({
  package: z.object({ name: z.string(), version: z.string() }),
  dependencies: z.record(z.string(), z.string()).default({}),
});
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
const cargo = `
[package]
name = "demo"
version = "0.1.0"

[dependencies]
serde = "1"
`;

describe("parseToml", () => {
  it("parses a document into plain values", async () => {
    expect(await parseToml(cargo)).toEqual({
      package: { name: "demo", version: "0.1.0" },
      dependencies: { serde: "1" },
    });
    expect(parseTomlSync('a = [1, 2.5, "x", true]\n[[t]]\nb = 1\n[[t]]\nb = 2')).toEqual({
      a: [1, 2.5, "x", true],
      t: [{ b: 1 }, { b: 2 }],
    });
  });

  it("returns a table type by default and the type argument when given", async () => {
    expectTypeOf(await parseToml("a = 1")).toEqualTypeOf<TomlTable | TomlParseError>();
    expectTypeOf(parseTomlSync<any>("a = 1")).toBeAny();
  });

  it("validates with a schema", async () => {
    const manifest = await parseToml(cargo, Manifest);
    expectTypeOf(manifest).toEqualTypeOf<
      z.infer<typeof Manifest> | TomlParseError | ValidationError
    >();
    expect(manifest).toMatchObject({ package: { name: "demo" } });
    expect(await parseToml("[package]\nname = 1", Manifest)).toBeInstanceOf(ValidationError);
    expect(parseTomlSync('[package]\nname = "a"', Manifest)).toBeInstanceOf(ValidationError);
  });

  it("reads dates as TomlDate, an empty input as an empty table, and ignores a BOM", async () => {
    const value = (await parseToml("d = 1979-05-27T07:32:00Z")) as { d: TomlDate };
    expect(value.d).toBeInstanceOf(TomlDate);
    expect(value.d).toBeInstanceOf(Date);
    expect(value.d.toISOString()).toBe("1979-05-27T07:32:00.000Z");
    expect(await parseToml("")).toEqual({});
    expect(await parseToml("﻿a = 1")).toEqual({ a: 1 });
  });
});

describe("invalid TOML", () => {
  it.each([
    ["a = ", 1],
    ["a = 1\na = 2", 2],
    ["[t]\nx = 1\n[t]\ny = 2", 3],
    ['a = "unterminated', 1],
    ["a = 1 b = 2", 1],
    ["[table\nx = 1", 1],
    ["a = 0x", 1],
    ["n = 9223372036854775807", 1],
  ])("returns a TomlParseError with its line for %j", async (text, line) => {
    const error = (await parseToml(text)) as TomlParseError;
    expect(error).toBeInstanceOf(TomlParseError);
    expect(error.line).toBe(line);
    expect(error.column).toBeTypeOf("number");
    expect(error.cause).toBeInstanceOf(Error);
  });

  it("refuses an integer too large to represent instead of rounding it", async () => {
    const error = (await parseToml("n = 9007199254740993")) as TomlParseError;
    expect(error).toBeInstanceOf(TomlParseError);
    expect(error.message).toMatch(/losslessly/);
  });

  it("stops excessive nesting without throwing", async () => {
    const deep = `a = ${"[".repeat(5000)}${"]".repeat(5000)}`;
    expect(await parseToml(deep)).toBeInstanceOf(TomlParseError);
  });

  it("does not pollute Object.prototype through __proto__", async () => {
    await parseToml('["__proto__"]\npolluted = true');
    await parseToml("__proto__ = 1");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it.each([null, undefined, 1, {}, Buffer.from("a = 1")])(
    "rejects non-string input %j without throwing",
    async (input) => {
      const text = input as unknown as string;
      expect(await parseToml(text)).toBeInstanceOf(TomlParseError);
      expect(parseTomlSync(text)).toBeInstanceOf(TomlParseError);
      expect(await parseToml(text, Manifest)).toBeInstanceOf(TomlParseError);
    },
  );

  it("throws a TypeError for an async schema in parseTomlSync, after parse errors", async () => {
    expect(() => parseTomlSync('name = "a"', asyncName)).toThrow(TypeError);
    expect(parseTomlSync("name = ", asyncName)).toBeInstanceOf(TomlParseError);
    expect(await parseToml('name = "a"', asyncName)).toEqual({ name: "a" });
    expect(await parseToml("x = 1", asyncName)).toBeInstanceOf(ValidationError);
  });
});
