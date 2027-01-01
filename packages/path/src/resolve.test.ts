import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { PathTraversalError, safeResolve, safeResolveSync } from "./index";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "doublestd-path-")));
const base = join(tmp, "base");
const outside = join(tmp, "outside");
mkdirSync(join(base, "dir"), { recursive: true });
mkdirSync(outside);
writeFileSync(join(base, "dir", "a.txt"), "");
// Junctions need no privileges on Windows; the type is ignored elsewhere.
symlinkSync(outside, join(base, "escape"), "junction");
symlinkSync(join(base, "dir"), join(base, "inner"), "junction");

afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe.each([
  ["safeResolve", safeResolve],
  ["safeResolveSync", safeResolveSync],
] as const)("%s", (_, resolveIn) => {
  it("returns an existing file", async () => {
    expect(await resolveIn(base, "dir/a.txt")).toBe(join(base, "dir", "a.txt"));
  });

  it("returns a path that doesn't exist yet", async () => {
    expect(await resolveIn(base, "dir/new/b.txt")).toBe(join(base, "dir", "new", "b.txt"));
  });

  it("follows a symlink that stays inside", async () => {
    expect(await resolveIn(base, "inner/a.txt")).toBe(join(base, "dir", "a.txt"));
  });

  it.each(["escape", "escape/x.txt", "escape/new/x.txt"])("rejects %s", async (segment) => {
    expect(await resolveIn(base, segment)).toBeInstanceOf(PathTraversalError);
  });

  it("keeps the lexical checks", async () => {
    expect(await resolveIn(base, "../outside")).toBeInstanceOf(PathTraversalError);
  });

  it("starts over at an absolute segment, like path.resolve", async () => {
    expect(await resolveIn(base, outside)).toBeInstanceOf(PathTraversalError);
    expect(await resolveIn(base, join(base, "dir"))).toBe(join(base, "dir"));
  });

  it("resolves a relative base against the cwd", async () => {
    const relativeBase = relative(process.cwd(), base);
    expect(await resolveIn(relativeBase, "dir/a.txt")).toBe(join(base, "dir", "a.txt"));
  });

  it("returns the file system error for a missing base", async () => {
    const result = await resolveIn(join(tmp, "missing"), "a.txt");
    expect(result).toBeInstanceOf(Error);
    expect(result).not.toBeInstanceOf(PathTraversalError);
  });
});
