import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
} from "vitest";
import { z } from "zod";
import { EnvFileNotFoundError, ValidationError, loadEnv, loadEnvOrThrow } from "./index";

const Env = z.object({
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.url(),
  GREETING: z.string().optional(),
});
let dir: string;
let original: NodeJS.ProcessEnv;
const file = (name: string) => join(dir, name);

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "doublestd-env-"));
  await writeFile(
    file(".env"),
    [
      "# comment",
      "DATABASE_URL=https://from-file",
      "PORT=8080",
      'GREETING="hello world"',
      "export EXPORTED=1",
    ].join("\n"),
  );
  await writeFile(file("bad.env"), "PORT=abc\nDATABASE_URL=https://x\n");
});

afterAll(() => rm(dir, { recursive: true, force: true }));

// loadEnv writes into process.env for real, so put it back after every test.
beforeEach(() => {
  original = { ...process.env };
});
afterEach(() => {
  for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
  Object.assign(process.env, original);
});

describe("loadEnv", () => {
  it("loads the file into process.env and validates it", async () => {
    const env = await loadEnv(Env, file(".env"));
    expectTypeOf(env).toEqualTypeOf<
      z.infer<typeof Env> | ValidationError | EnvFileNotFoundError | NodeJS.ErrnoException
    >();
    expect(env).toEqual({ PORT: 8080, DATABASE_URL: "https://from-file", GREETING: "hello world" });
    expect(process.env.DATABASE_URL).toBe("https://from-file");
    expect(process.env.EXPORTED).toBe("1");
  });

  it("does not overwrite variables already set, like process.loadEnvFile", async () => {
    process.env.DATABASE_URL = "https://from-process";
    process.env.PORT = "";
    const env = await loadEnv(Env, file(".env"));
    expect(process.env.DATABASE_URL).toBe("https://from-process");
    expect(process.env.PORT).toBe("");
    // An empty variable counts as unset when validating, so the default applies.
    expect(env).toMatchObject({ DATABASE_URL: "https://from-process", PORT: 3000 });
  });

  it("loads the file even when validation fails", async () => {
    expect(await loadEnv(Env, file("bad.env"))).toBeInstanceOf(ValidationError);
    expect(process.env.PORT).toBe("abc");
  });

  it("returns an EnvFileNotFoundError for a missing file", async () => {
    const missing = file("missing.env");
    const error = (await loadEnv(Env, missing)) as EnvFileNotFoundError;
    expect(error).toBeInstanceOf(EnvFileNotFoundError);
    expect(error.path).toBe(missing);
    expect(error.message).toContain(missing);
    expect((error.cause as NodeJS.ErrnoException).code).toBe("ENOENT");
  });

  it("returns other read errors as they are", async () => {
    // A directory: EISDIR on Linux, ERR_INVALID_ARG_TYPE on Windows.
    const error = (await loadEnv(Env, dir)) as NodeJS.ErrnoException;
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(EnvFileNotFoundError);
    expect(error.code).toBeDefined();
  });

  it("reads .env in the working directory by default", async () => {
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      expect(await loadEnv(Env)).toMatchObject({ DATABASE_URL: "https://from-file" });
    } finally {
      process.chdir(cwd);
    }
  });
});

describe("loadEnvOrThrow", () => {
  it("resolves to the typed output", async () => {
    const env = await loadEnvOrThrow(Env, file(".env"));
    expectTypeOf(env).toEqualTypeOf<z.infer<typeof Env>>();
    expect(env.PORT).toBe(8080);
  });

  it("rejects with the ValidationError, EnvFileNotFoundError or fs error", async () => {
    await expect(loadEnvOrThrow(Env, file("bad.env"))).rejects.toBeInstanceOf(ValidationError);
    await expect(loadEnvOrThrow(Env, file("missing.env"))).rejects.toBeInstanceOf(
      EnvFileNotFoundError,
    );
    await expect(loadEnvOrThrow(Env, dir)).rejects.toHaveProperty("code");
  });
});
