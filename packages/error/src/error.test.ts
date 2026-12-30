import { runInNewContext } from "node:vm";
import { describe, expect, expectTypeOf, it } from "vitest";
import { attempt, toError } from "./index";

describe("toError", () => {
  it("returns errors as is, including subclasses", () => {
    const error = new TypeError("x");
    expect(toError(error)).toBe(error);
  });

  it("recognizes errors from another realm", () => {
    const foreign = runInNewContext("new RangeError('far')") as Error;
    expect(foreign instanceof Error).toBe(false);
    expect(toError(foreign)).toBe(foreign);
  });

  it("uses a thrown string as the message", () => {
    const error = toError("boom");
    expect(error.message).toBe("boom");
    expect(error.cause).toBe("boom");
  });

  it.each([undefined, null, 0, false, Symbol("s"), { code: 1 }, [1], () => {}, 10n])(
    "wraps %s with the value as cause",
    (value) => {
      const error = toError(value);
      expect(error).toBeInstanceOf(Error);
      expect(error.cause).toBe(value);
      expect(error.message).toMatch(/^Non-error value thrown/);
    },
  );

  it("does not treat error-like objects as errors", () => {
    const fake = { name: "Error", message: "fake", stack: "" };
    expect(toError(fake)).not.toBe(fake);
  });

  it("never throws, even for a hostile value", () => {
    const hostile = new Proxy(
      {},
      {
        get() {
          throw new Error("trap");
        },
        getPrototypeOf() {
          throw new Error("trap");
        },
        ownKeys() {
          throw new Error("trap");
        },
      },
    );
    const error = toError(hostile);
    expect(error).toBeInstanceOf(Error);
    expect(error.cause).toBe(hostile);
    expect(toError(Object.create(null))).toBeInstanceOf(Error);
  });
});

describe("attempt", () => {
  it("returns the value of a sync function synchronously", () => {
    const result = attempt(() => JSON.parse("[1]") as number[]);
    expectTypeOf(result).toEqualTypeOf<number[] | Error>();
    expect(result).toEqual([1]);
  });

  it("returns what a sync function throws", () => {
    expect(attempt(() => JSON.parse("{"))).toBeInstanceOf(SyntaxError);
    const result = attempt((): string => {
      throw "plain";
    });
    expect((result as Error).message).toBe("plain");
  });

  it("resolves async functions and promises", async () => {
    const fromFn = attempt(async () => 1);
    expectTypeOf(fromFn).toEqualTypeOf<Promise<number | Error>>();
    expect(await fromFn).toBe(1);
    expect(await attempt(Promise.resolve("x"))).toBe("x");
  });

  it("returns rejections as errors instead of rejecting", async () => {
    expect(await attempt(Promise.reject(new Error("no")))).toBeInstanceOf(Error);
    expect(await attempt(async () => Promise.reject(42))).toMatchObject({ cause: 42 });
    expect(
      await attempt(async () => {
        throw new TypeError("t");
      }),
    ).toBeInstanceOf(TypeError);
  });

  it("handles thenables and functions that throw before returning a promise", async () => {
    const thenable: PromiseLike<number> = {
      // A non-Promise thenable is exactly what this test needs.
      // oxlint-disable-next-line unicorn/no-thenable
      then: (_resolve, reject) => {
        reject?.("bad");
        return thenable as never;
      },
    };
    expect(await attempt(thenable)).toMatchObject({ message: "bad" });
    const throwsEarly = (): Promise<number> => {
      throw new Error("early");
    };
    expect(await attempt(throwsEarly)).toBeInstanceOf(Error);
  });

  it("does not leave unhandled rejections behind", async () => {
    let unhandled = false;
    const onUnhandled = () => (unhandled = true);
    process.on("unhandledRejection", onUnhandled);
    await attempt(Promise.reject(new Error("x")));
    await new Promise((resolve) => setTimeout(resolve, 10));
    process.off("unhandledRejection", onUnhandled);
    expect(unhandled).toBe(false);
  });
});
