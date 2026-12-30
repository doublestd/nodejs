import type { StandardSchemaV1 } from "@standard-schema/spec";
import { describe, expect, expectTypeOf, it } from "vitest";
import { z } from "zod";
import {
  JsonParseError,
  ValidationError,
  parseJson,
  parseJsonc,
  parseJsonl,
  parseJsonSync,
  parseJsoncSync,
  parseJsonlSync,
  stripJsonc,
} from "./index";

const User = z.object({ name: z.string() });

describe("parseJson", () => {
  it("parses valid JSON", () => {
    expect(parseJsonSync('{"a":[1,2]}')).toEqual({ a: [1, 2] });
  });

  it("returns unknown by default and the given type argument otherwise", () => {
    expectTypeOf(parseJsonSync("1")).toEqualTypeOf<unknown>();
    expectTypeOf(parseJsonSync<any>("1")).toBeAny();
    expectTypeOf(parseJsoncSync<{ a: number }>("{}")).toEqualTypeOf<
      { a: number } | JsonParseError
    >();
    expectTypeOf(parseJsonlSync<any>("1")).toEqualTypeOf<any[] | JsonParseError>();
  });

  it("returns JsonParseError instead of throwing", () => {
    expect(parseJsonSync("{")).toBeInstanceOf(JsonParseError);
  });

  it("validates with a schema", async () => {
    expect(await parseJson('{"name":"a"}', User)).toEqual({ name: "a" });
    expect(await parseJson('{"name":1}', User)).toBeInstanceOf(ValidationError);
    expect(await parseJson("nope", User)).toBeInstanceOf(JsonParseError);
  });
});

describe("parseJsonc", () => {
  it("strips comments and trailing commas", () => {
    const text = `{
      // line comment
      "a": 1, /* block
      comment */ "b": [1, 2, /* x */ ],
    }`;
    expect(parseJsoncSync(text)).toEqual({ a: 1, b: [1, 2] });
  });

  it("leaves comment-like text and commas inside strings alone", () => {
    expect(parseJsoncSync('{"url":"http://x/*y*/", "s": ",]", "q": "a\\"//b"}')).toEqual({
      url: "http://x/*y*/",
      s: ",]",
      q: 'a"//b',
    });
  });

  it("rejects what JSON rejects after stripping", () => {
    expect(parseJsoncSync("[,]")).toBeInstanceOf(JsonParseError);
    expect(parseJsoncSync("{,}")).toBeInstanceOf(JsonParseError);
    expect(parseJsoncSync("[1,,]")).toBeInstanceOf(JsonParseError);
    expect(parseJsoncSync("[1] /* open")).toBeInstanceOf(JsonParseError);
  });

  it("validates with a schema", async () => {
    expect(await parseJsonc('{"name":"a", // hi\n}', User)).toEqual({ name: "a" });
    expect(await parseJsonc("{}", User)).toBeInstanceOf(ValidationError);
  });
});

describe("parseJsonl", () => {
  it("parses one value per line and skips blank lines", () => {
    expect(parseJsonlSync('{"a":1}\r\n\n[2]\n"x"\n')).toEqual([{ a: 1 }, [2], "x"]);
    expect(parseJsonlSync("")).toEqual([]);
  });

  it("reports the failing line", () => {
    const error = parseJsonlSync('1\n\n{"a":\n3');
    expect(error).toBeInstanceOf(JsonParseError);
    expect((error as JsonParseError).line).toBe(3);
  });

  it("validates every record and prefixes issue paths with the index", async () => {
    expect(await parseJsonl('{"name":"a"}\n{"name":"b"}', User)).toEqual([
      { name: "a" },
      { name: "b" },
    ]);
    const error = await parseJsonl('{"name":"a"}\n{"name":2}', User);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).issues[0]?.path).toEqual([1, "name"]);
    expect(await parseJsonl("{", User)).toBeInstanceOf(JsonParseError);
  });
});

const asyncUser: StandardSchemaV1<unknown, { name: string }> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: async (value) =>
      typeof value === "object" && value !== null && typeof (value as any).name === "string"
        ? { value: value as { name: string } }
        : { issues: [{ message: "not a user" }] },
  },
};

describe("invalid input", () => {
  const notJson = [
    "",
    "   ",
    "{'a': 1}",
    "{a: 1}",
    "[1, 2",
    '{"a": 1}}',
    "1 2",
    "NaN",
    "undefined",
    "0x10",
    "01",
    "+1",
    '"\t"',
    '"\\x41"',
    "\uFEFF",
    "{}\uFEFF",
    "\uFEFF\uFEFF{}",
  ];

  it.each(notJson)("parseJson rejects %j", (text) => {
    expect(parseJsonSync(text)).toBeInstanceOf(JsonParseError);
  });

  it.each(notJson)("parseJsonc rejects %j", (text) => {
    expect(parseJsoncSync(text)).toBeInstanceOf(JsonParseError);
  });

  it.each([null, undefined, 1, {}, [], Buffer.from("{}")])(
    "rejects non-string input %j without throwing",
    async (input) => {
      const text = input as unknown as string;
      expect(parseJsonSync(text)).toBeInstanceOf(JsonParseError);
      expect(parseJsoncSync(text)).toBeInstanceOf(JsonParseError);
      expect(parseJsonlSync(text)).toBeInstanceOf(JsonParseError);
      expect(await parseJson(text, User)).toBeInstanceOf(JsonParseError);
      expect(await parseJsonl(text, User)).toBeInstanceOf(JsonParseError);
    },
  );

  it("keeps the SyntaxError as the cause", () => {
    const error = parseJsonSync("{") as JsonParseError;
    expect(error.cause).toBeInstanceOf(SyntaxError);
    expect(error.line).toBeUndefined();
  });

  it("does not throw on deeply nested input", () => {
    expect(parseJsonSync("[".repeat(100_000))).toBeInstanceOf(JsonParseError);
    expect(parseJsoncSync("[".repeat(100_000))).toBeInstanceOf(JsonParseError);
  });

  it("does not pollute Object.prototype through __proto__", async () => {
    const text = '{"__proto__": {"polluted": true}}';
    parseJsonSync(text);
    parseJsoncSync(text);
    parseJsonlSync(text);
    await parseJson(text, z.any());
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("BOM", () => {
  it("ignores a leading BOM", async () => {
    expect(parseJsonSync('\uFEFF{"a":1}')).toEqual({ a: 1 });
    expect(parseJsoncSync('\uFEFF// c\n{"a":1,}')).toEqual({ a: 1 });
    expect(parseJsonlSync("\uFEFF1\n2")).toEqual([1, 2]);
    expect(await parseJson('\uFEFF{"name":"a"}', User)).toEqual({ name: "a" });
  });

  it("rejects a BOM anywhere else", () => {
    expect((parseJsonlSync("1\n\uFEFF2") as JsonParseError).line).toBe(2);
    expect(parseJsoncSync('{"a": \uFEFF1}')).toBeInstanceOf(JsonParseError);
  });
});

describe("parseJsonc edge cases", () => {
  it.each([
    "[,]",
    "{,}",
    "[1,,]",
    "[,1]",
    "1,",
    '{"a":1,,}',
    "[ /* c */ , ]",
    "[1, // c\n , ]",
    '{"a" /* c */ : , }',
    "/* only a comment */",
    "// only a comment",
    "[1] /* unterminated",
    "[1] /*/",
    "{} */",
    "[1 / 2]",
    '"unterminated',
    '"a\nb"',
  ])("rejects %j", (text) => {
    expect(parseJsoncSync(text)).toBeInstanceOf(JsonParseError);
  });

  it("handles escapes and comment markers next to strings", () => {
    expect(parseJsoncSync('["a\\\\" // c\n]')).toEqual(["a\\"]);
    expect(parseJsoncSync('["\\"," , ]')).toEqual(['",']);
    expect(parseJsoncSync('{"//": "/*", "*/": 1}')).toEqual({ "//": "/*", "*/": 1 });
    expect(parseJsoncSync("[1/**/,/**/]")).toEqual([1]);
    expect(parseJsoncSync('[[1,],{"a":[],},]')).toEqual([[1], { a: [] }]);
    expect(parseJsoncSync("1 // c\r\n")).toBe(1);
  });

  it("keeps line numbers of errors after comments", () => {
    const error = parseJsoncSync("/* a\nb */\n{x}") as JsonParseError;
    expect(error).toBeInstanceOf(JsonParseError);
    expect(error.message).toMatch(/line 3|position 11/);
  });

  it("strips many trailing commas in linear time", () => {
    const big = `[${"[1,],".repeat(200_000)}]`;
    const start = performance.now();
    const value = parseJsoncSync(big);
    expect(Array.isArray(value) && value.length).toBe(200_000);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe("parseJsonl edge cases", () => {
  it.each([
    ['{"a":1}\n{"b":', 2],
    ["1\n2 3", 2],
    ['{\n"a": 1\n}', 1],
    ["1\n\n\nnope", 4],
    ["1\r2", 1],
    ["// c\n1", 1],
    ["1,\n2", 1],
  ] as const)("rejects %j at line %i", (text, line) => {
    const error = parseJsonlSync(text);
    expect(error).toBeInstanceOf(JsonParseError);
    expect((error as JsonParseError).line).toBe(line);
  });

  it("skips whitespace-only lines", () => {
    expect(parseJsonlSync(" \t\r\n\n1\n \n")).toEqual([1]);
    expect(parseJsonlSync("\n\n")).toEqual([]);
  });

  it("reports a parse error before validating", async () => {
    expect(await parseJsonl('{"name":1}\n{', User)).toBeInstanceOf(JsonParseError);
  });

  it("collects issues from every failing record", async () => {
    const error = (await parseJsonl('{"name":1}\n{"name":"ok"}\n{}', User)) as ValidationError;
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.issues.map((issue) => issue.path?.[0])).toEqual([0, 2]);
  });

  it("prefixes the index even when an issue has no path", async () => {
    const error = (await parseJsonl('{"name":"a"}\n1', asyncUser)) as ValidationError;
    expect(error.issues).toEqual([{ message: "not a user", path: [1] }]);
  });
});

describe("async schemas", () => {
  it("awaits async validation", async () => {
    expect(await parseJson('{"name":"a"}', asyncUser)).toEqual({ name: "a" });
    expect(await parseJsonc("[] // c", asyncUser)).toBeInstanceOf(ValidationError);
    expect(await parseJsonl('{"name":"a"}', asyncUser)).toEqual([{ name: "a" }]);
  });

  it("joins issue messages into the error message", async () => {
    const error = (await parseJson("1", asyncUser)) as ValidationError;
    expect(error.message).toBe("not a user");
  });
});

describe("stripJsonc", () => {
  it("rejects non-string input", () => {
    expect(stripJsonc(undefined as unknown as string)).toBeInstanceOf(JsonParseError);
  });

  it("keeps the text length so error positions still match", () => {
    const text = '{"a": 1, /* c */ // d\n}';
    expect((stripJsonc(text) as string).length).toBe(text.length);
  });
});

describe("async by default, sync on request", () => {
  it("returns promises from the default parsers, even without a schema", async () => {
    const pending = [parseJson("1"), parseJsonc("1 // c"), parseJsonl("1\n2")];
    for (const promise of pending) expect(promise).toBeInstanceOf(Promise);
    expect(await Promise.all(pending)).toEqual([1, 1, [1, 2]]);
    expectTypeOf(parseJson<any>("1")).toEqualTypeOf<Promise<any>>();
    expectTypeOf(parseJsonl<number>("1")).toEqualTypeOf<Promise<number[] | JsonParseError>>();
  });

  it("resolves errors instead of rejecting", async () => {
    await expect(parseJson("{")).resolves.toBeInstanceOf(JsonParseError);
    await expect(parseJsonc("[,]")).resolves.toBeInstanceOf(JsonParseError);
    await expect(parseJsonl("1\n{")).resolves.toBeInstanceOf(JsonParseError);
    await expect(parseJson(undefined as unknown as string)).resolves.toBeInstanceOf(JsonParseError);
  });

  it("validates synchronously with a sync schema", () => {
    expect(parseJsonSync('{"name":"a"}', User)).toEqual({ name: "a" });
    expect(parseJsoncSync('{"name":1,}', User)).toBeInstanceOf(ValidationError);
    expect(parseJsonlSync('{"name":"a"}\n{}', User)).toBeInstanceOf(ValidationError);
    expectTypeOf(parseJsonSync("{}", User)).toEqualTypeOf<
      { name: string } | JsonParseError | ValidationError
    >();
  });

  it("throws a TypeError for an async schema in the sync parsers", () => {
    const AsyncUser = z.object({ name: z.string().refine(async () => true) });
    expect(() => parseJsonSync('{"name":"a"}', asyncUser)).toThrow(TypeError);
    expect(() => parseJsoncSync('{"name":"a"}', AsyncUser)).toThrow(TypeError);
    expect(() => parseJsonlSync('{"name":"a"}', asyncUser)).toThrow(TypeError);
  });

  it("reports a parse error before touching an async schema", () => {
    expect(parseJsonSync("{", asyncUser)).toBeInstanceOf(JsonParseError);
    expect(parseJsonlSync("", asyncUser)).toEqual([]);
  });
});
