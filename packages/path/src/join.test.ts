import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PathTraversalError, safeJoin, safeJoinSync } from "./index";

const base = resolve("base");

describe("safeJoinSync", () => {
  it.each([
    [["a.txt"], join(base, "a.txt")],
    [["dir", "a.txt"], join(base, "dir", "a.txt")],
    [["dir/../a.txt"], join(base, "a.txt")],
    [["..foo"], join(base, "..foo")],
    [["/etc/passwd"], join(base, "etc", "passwd")],
    [[""], base],
    [["."], base],
  ])("joins %j inside the base like path.join", (segments, expected) => {
    expect(safeJoinSync(base, ...segments)).toBe(expected);
  });

  it("keeps a relative base relative", () => {
    expect(safeJoinSync("uploads", "dir/a.txt")).toBe(join("uploads", "dir", "a.txt"));
    expect(safeJoinSync("./uploads", "../uploads/a.txt")).toBe(join("uploads", "a.txt"));
  });

  it.each([[".."], ["../etc/passwd"], ["dir/../../x"], ["a", "..", ".."]])(
    "rejects %j",
    (...segments) => {
      expect(safeJoinSync(base, ...segments)).toBeInstanceOf(PathTraversalError);
    },
  );

  it("rejects leaving a relative base", () => {
    expect(safeJoinSync("uploads", "../x")).toBeInstanceOf(PathTraversalError);
  });

  it("rejects a sibling directory that shares the base's prefix", () => {
    expect(safeJoinSync(base, "../base-other/x")).toBeInstanceOf(PathTraversalError);
  });

  it("rejects NUL bytes", () => {
    expect(safeJoinSync(base, "a.txt\0.png")).toBeInstanceOf(PathTraversalError);
  });

  it.runIf(process.platform === "win32")("rejects a drive-qualified segment", () => {
    expect(safeJoinSync(base, "Z:\\x")).toBeInstanceOf(PathTraversalError);
  });
});

describe("safeJoin", () => {
  it("resolves to the same result as safeJoinSync", async () => {
    expect(await safeJoin("uploads", "dir/a.txt")).toBe(join("uploads", "dir", "a.txt"));
    expect(await safeJoin(base, "../x")).toBeInstanceOf(PathTraversalError);
  });
});
