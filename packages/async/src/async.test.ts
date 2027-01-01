import { describe, expect, expectTypeOf, it } from "vitest";
import { toAsync } from "./index";

describe("toAsync", () => {
  it("resolves with the return value", async () => {
    expect(await toAsync(() => "hoge")()).toBe("hoge");
  });

  it("passes the arguments through", async () => {
    const add = toAsync((a: number, b: number) => a + b);
    expect(await add(1, 3)).toBe(4);
    expectTypeOf(add).toEqualTypeOf<(a: number, b: number) => Promise<number>>();
  });

  it("runs fn synchronously when called", () => {
    let ran = false;
    void toAsync(() => (ran = true))();
    expect(ran).toBe(true);
  });

  it("rejects instead of throwing synchronously", async () => {
    const boom = toAsync(() => {
      throw new Error("boom");
    });
    const result = boom();
    expect(result).toBeInstanceOf(Promise);
    await expect(result).rejects.toThrow("boom");
  });

  it("flattens a returned promise", async () => {
    const wrapped = toAsync(() => Promise.resolve(1));
    expectTypeOf(wrapped).returns.toEqualTypeOf<Promise<number>>();
    expect(await wrapped()).toBe(1);
  });

  it("keeps generic type parameters", async () => {
    const identity = toAsync(<T>(value: T) => value);
    expectTypeOf(identity("a")).toEqualTypeOf<Promise<string>>();
    expect(await identity("a")).toBe("a");
  });

  it("calls fn without a this", async () => {
    const counter = {
      count: 1,
      get(this: { count: number } | undefined) {
        return this?.count;
      },
    };
    expect(await toAsync(counter.get)()).toBeUndefined();
    expect(await toAsync(counter.get.bind(counter))()).toBe(1);
  });
});
