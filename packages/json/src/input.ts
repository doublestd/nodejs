import { JsonParseError } from "./Error/JsonParseError";

const BOM = "\uFEFF";

export function notStringError(): JsonParseError {
  return new JsonParseError("Input must be a string.");
}

/**
 * Rejects non-strings, which `JSON.parse` would coerce (`JSON.parse(1)` is 1) and so hide the
 * caller's bug, and drops a leading BOM, which `readFile(path, "utf8")` keeps.
 */
export function readInput(text: string): string | JsonParseError {
  if (typeof text !== "string") return notStringError();
  return text.startsWith(BOM) ? text.slice(1) : text;
}

export function parseOrError(text: string, line?: number): unknown {
  try {
    return JSON.parse(text);
  } catch (cause) {
    return new JsonParseError((cause as Error).message, line, { cause });
  }
}
