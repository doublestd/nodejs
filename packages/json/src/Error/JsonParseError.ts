/**
 * Returned by the parsers when the text isn't valid JSON, JSONC or JSONL.
 * For JSONL, `line` is the 1-based line number that failed.
 *
 * @example
 * const value = parseJsonc(text);
 * if (value instanceof JsonParseError) console.error(value.message, value.line);
 */
export class JsonParseError extends Error {
  constructor(
    message: string,
    readonly line?: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
