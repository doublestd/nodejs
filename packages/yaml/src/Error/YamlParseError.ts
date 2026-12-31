/**
 * Returned by the parsers when the text isn't valid YAML. `line` and `column` are
 * 1-based and point at the problem when the parser knows where it is.
 *
 * @example
 * const config = await parseYaml(text);
 * if (config instanceof YamlParseError) console.error(config.line, config.message);
 */
export class YamlParseError extends Error {
  constructor(
    message: string,
    readonly line?: number,
    readonly column?: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
