import type { StandardSchemaV1 } from "@standard-schema/spec";
import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import { z } from "zod";
import { ValidationError, parseEnv, parseEnvOrThrow } from "./index";

const Env = z.object({
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
  DEBUG: z.stringbool().default(false),
});

afterEach(() => vi.unstubAllEnvs());

describe("parseEnv", () => {
  it("reads process.env by default", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://localhost/db");
    vi.stubEnv("PORT", "8080");
    const env = await parseEnv(Env);
    expect(env).toEqual({ PORT: 8080, DATABASE_URL: "postgres://localhost/db", DEBUG: false });
    expectTypeOf(env).toEqualTypeOf<z.infer<typeof Env> | ValidationError>();
  });

  it("reads a given source", async () => {
    expect(await parseEnv(Env, { DATABASE_URL: "https://x", DEBUG: "true" })).toEqual({
      PORT: 3000,
      DATABASE_URL: "https://x",
      DEBUG: true,
    });
  });

  it("treats empty values as unset", async () => {
    expect(await parseEnv(Env, { DATABASE_URL: "https://x", PORT: "" })).toMatchObject({
      PORT: 3000,
    });
    const error = await parseEnv(Env, { DATABASE_URL: "" });
    expect(error).toBeInstanceOf(ValidationError);
  });

  it("names every failing variable in the message", async () => {
    const error = (await parseEnv(Env, { PORT: "abc", DEBUG: "maybe" })) as ValidationError;
    expect(error).toBeInstanceOf(ValidationError);
    const names = error.message.split("\n").map((line) => line.split(":")[0]);
    expect(names.sort()).toEqual(["DATABASE_URL", "DEBUG", "PORT"]);
  });

  it("does not leak values into the message", async () => {
    const error = (await parseEnv(z.object({ TOKEN: z.uuid() }), {
      TOKEN: "super-secret-value",
    })) as ValidationError;
    expect(error.message).not.toContain("super-secret-value");
  });

  it("formats object path segments and pathless issues", async () => {
    const schema: StandardSchemaV1<unknown, never> = {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: () => ({ issues: [{ message: "a", path: [{ key: "X" }] }, { message: "b" }] }),
      },
    };
    expect(((await parseEnv(schema, {})) as ValidationError).message).toBe("X: a\nb");
  });

  it("does not let the schema mutate process.env or the source", async () => {
    vi.stubEnv("KEEP", "1");
    const source = { KEEP: "1" };
    const mutating: StandardSchemaV1<Record<string, unknown>> = {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (value) => {
          const env = value as Record<string, unknown>;
          delete env.KEEP;
          env.ADDED = "x";
          return { value: env };
        },
      },
    };
    await parseEnv(mutating);
    await parseEnv(mutating, source);
    expect(process.env.KEEP).toBe("1");
    expect(process.env.ADDED).toBeUndefined();
    expect(source).toEqual({ KEEP: "1" });
  });

  it("does not let a __proto__ variable change the prototype", async () => {
    const source = JSON.parse('{"__proto__": "x", "A": "1"}') as Record<string, string>;
    const env = (await parseEnv(z.record(z.string(), z.string()), source)) as Record<
      string,
      string
    >;
    expect(Object.getPrototypeOf(env)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).A).toBeUndefined();
  });

  it("awaits async schemas", async () => {
    const schema = z.object({ A: z.string().refine(async (value) => value === "ok") });
    expect(await parseEnv(schema, { A: "ok" })).toEqual({ A: "ok" });
    expect(await parseEnv(schema, { A: "no" })).toBeInstanceOf(ValidationError);
  });

  it("returns a ValidationError when the source has no variables the schema needs", async () => {
    expect(await parseEnv(Env, {})).toBeInstanceOf(ValidationError);
  });
});

describe("parseEnvOrThrow", () => {
  it("resolves to the typed output", async () => {
    const env = await parseEnvOrThrow(Env, { DATABASE_URL: "https://x" });
    expectTypeOf(env).toEqualTypeOf<z.infer<typeof Env>>();
    expect(env).toEqual({ PORT: 3000, DATABASE_URL: "https://x", DEBUG: false });
  });

  it("reads process.env by default", async () => {
    vi.stubEnv("DATABASE_URL", "https://y");
    expect((await parseEnvOrThrow(Env)).DATABASE_URL).toBe("https://y");
  });

  it("rejects with the ValidationError", async () => {
    const promise = parseEnvOrThrow(Env, { PORT: "abc" });
    await expect(promise).rejects.toBeInstanceOf(ValidationError);
    await expect(promise).rejects.toThrow(/^(DATABASE_URL|PORT): /);
  });

  it("treats empty values as unset, like parseEnv", async () => {
    await expect(parseEnvOrThrow(Env, { DATABASE_URL: "" })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});
