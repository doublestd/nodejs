import { JsonParseError } from "./Error/JsonParseError";
import { notStringError } from "./input";

/**
 * Turns JSONC into plain JSON by removing `//` and `/* *\/` comments and
 * trailing commas. Comments and a leading BOM become spaces, so `JSON.parse` error positions
 * still point at the original text.
 *
 * Returns a {@link JsonParseError} for an unterminated block comment. Anything
 * else that isn't valid JSON is left for `JSON.parse` to report.
 *
 * @example
 * JSON.parse(stripJsonc('{ "a": 1, // note\n }')); // { a: 1 }
 */
export function stripJsonc(text: string): string | JsonParseError {
  if (typeof text !== "string") return notStringError();
  // An array, not string concatenation, so dropping a trailing comma is O(1).
  const out: string[] = [];
  let pendingCommaAt = -1;
  let lastToken = "";
  // A leading BOM becomes a space, which keeps the length and lets JSON.parse accept it.
  let i = 0;
  if (text.startsWith("\uFEFF")) {
    out.push(" ");
    i = 1;
  }
  while (i < text.length) {
    const ch = text[i]!;
    const next = text[i + 1];

    if (ch === '"') {
      const start = i++;
      while (i < text.length && text[i] !== '"' && text[i] !== "\n") {
        i += text[i] === "\\" ? 2 : 1;
      }
      i++;
      out.push(text.slice(start, i));
      pendingCommaAt = -1;
      lastToken = '"';
      continue;
    }

    if (ch === "/" && next === "/") {
      const end = text.indexOf("\n", i);
      const stop = end === -1 ? text.length : end;
      out.push(" ".repeat(stop - i));
      i = stop;
      continue;
    }

    if (ch === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end === -1) return new JsonParseError("Unterminated block comment.");
      // Keep newlines so line numbers in later errors stay right.
      out.push(text.slice(i, end + 2).replace(/[^\n]/g, " "));
      i = end + 2;
      continue;
    }

    // A comma right after `[`, `{` or another comma isn't trailing; JSON.parse must reject it.
    if (ch === ",") {
      pendingCommaAt = "[{,".includes(lastToken) ? -1 : out.length;
    } else if ((ch === "}" || ch === "]") && pendingCommaAt !== -1) {
      out[pendingCommaAt] = " ";
      pendingCommaAt = -1;
    } else if (!/\s/.test(ch)) {
      pendingCommaAt = -1;
    }
    if (!/\s/.test(ch)) lastToken = ch;
    out.push(ch);
    i++;
  }
  return out.join("");
}
