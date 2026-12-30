import { JsonParseError } from "./Error/JsonParseError";

/**
 * Turns JSONC into plain JSON by removing `//` and `/* *\/` comments and
 * trailing commas. Comments become spaces, so `JSON.parse` error positions
 * still point at the original text.
 *
 * Returns a {@link JsonParseError} for an unterminated block comment. Anything
 * else that isn't valid JSON is left for `JSON.parse` to report.
 *
 * @example
 * JSON.parse(stripJsonc('{ "a": 1, // note\n }')); // { a: 1 }
 */
export function stripJsonc(text: string): string | JsonParseError {
  let out = "";
  let pendingCommaAt = -1;
  let lastToken = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    const next = text[i + 1];

    if (ch === '"') {
      const start = i++;
      while (i < text.length && text[i] !== '"' && text[i] !== "\n") {
        i += text[i] === "\\" ? 2 : 1;
      }
      i++;
      out += text.slice(start, i);
      pendingCommaAt = -1;
      lastToken = '"';
      continue;
    }

    if (ch === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") {
        out += " ";
        i++;
      }
      continue;
    }

    if (ch === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end === -1) return new JsonParseError("Unterminated block comment.");
      // Keep newlines so line numbers in later errors stay right.
      out += text.slice(i, end + 2).replace(/[^\n]/g, " ");
      i = end + 2;
      continue;
    }

    // A comma right after `[`, `{` or another comma isn't trailing; JSON.parse must reject it.
    if (ch === ",") {
      pendingCommaAt = "[{,".includes(lastToken) ? -1 : out.length;
    } else if ((ch === "}" || ch === "]") && pendingCommaAt !== -1) {
      out = `${out.slice(0, pendingCommaAt)} ${out.slice(pendingCommaAt + 1)}`;
      pendingCommaAt = -1;
    } else if (!/\s/.test(ch)) {
      pendingCommaAt = -1;
    }
    if (!/\s/.test(ch)) lastToken = ch;
    out += ch;
    i++;
  }
  return out;
}
