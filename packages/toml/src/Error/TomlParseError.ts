/**
 * Returned by the parsers when the text isn't valid TOML. `line` and `column` are
 * 1-based and point at the problem when the parser knows where it is.
 *
 * @example
 * const config = await parseToml(text);
 * if (config instanceof TomlParseError) console.error(config.line, config.message);
 */
export class TomlParseError extends Error {
  constructor(
    message: string,
    readonly line?: number,
    readonly column?: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
