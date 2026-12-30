import { describe, expect, expectTypeOf, it } from "vitest";
import { z } from "zod";
import { JsonParseError, ValidationError, parseJson, parseJsonc, parseJsonl } from "./index";

const User = z.object({ name: z.string() });

describe("parseJson", () => {
  it("parses valid JSON", () => {
    expect(parseJson('{"a":[1,2]}')).toEqual({ a: [1, 2] });
  });

  it("returns unknown by default and the given type argument otherwise", () => {
    expectTypeOf(parseJson("1")).toEqualTypeOf<unknown>();
    expectTypeOf(parseJson<any>("1")).toBeAny();
    expectTypeOf(parseJsonc<{ a: number }>("{}")).toEqualTypeOf<{ a: number } | JsonParseError>();
    expectTypeOf(parseJsonl<any>("1")).toEqualTypeOf<any[] | JsonParseError>();
  });

  it("returns JsonParseError instead of throwing", () => {
    expect(parseJson("{")).toBeInstanceOf(JsonParseError);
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
    expect(parseJsonc(text)).toEqual({ a: 1, b: [1, 2] });
  });

  it("leaves comment-like text and commas inside strings alone", () => {
    expect(parseJsonc('{"url":"http://x/*y*/", "s": ",]", "q": "a\\"//b"}')).toEqual({
      url: "http://x/*y*/",
      s: ",]",
      q: 'a"//b',
    });
  });

  it("rejects what JSON rejects after stripping", () => {
    expect(parseJsonc("[,]")).toBeInstanceOf(JsonParseError);
    expect(parseJsonc("{,}")).toBeInstanceOf(JsonParseError);
    expect(parseJsonc("[1,,]")).toBeInstanceOf(JsonParseError);
    expect(parseJsonc("[1] /* open")).toBeInstanceOf(JsonParseError);
  });

  it("validates with a schema", async () => {
    expect(await parseJsonc('{"name":"a", // hi\n}', User)).toEqual({ name: "a" });
    expect(await parseJsonc("{}", User)).toBeInstanceOf(ValidationError);
  });
});

describe("parseJsonl", () => {
  it("parses one value per line and skips blank lines", () => {
    expect(parseJsonl('{"a":1}\r\n\n[2]\n"x"\n')).toEqual([{ a: 1 }, [2], "x"]);
    expect(parseJsonl("")).toEqual([]);
  });

  it("reports the failing line", () => {
    const error = parseJsonl('1\n\n{"a":\n3');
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
