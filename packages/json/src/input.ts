import { JsonParseError } from "./Error/JsonParseError";

export function notStringError(): JsonParseError {
  return new JsonParseError("Input must be a string.");
}
