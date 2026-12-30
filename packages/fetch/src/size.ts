/** Largest response body `safeFetch` accepts, in bytes (1 MiB). */
export const MAX_BYTES = 1024 * 1024;

/**
 * Returns false if the response body is larger than {@link MAX_BYTES}.
 * Reads the body to the end, or cancels it once over the limit, so the
 * response can't be read afterwards: pass a clone.
 *
 * @example
 * if (!(await isValidSize(response.clone()))) return new BodySizeError("too large");
 */
export async function isValidSize(response: Response) {
  const body = response.body;

  if (body === null) {
    return true;
  }

  const reader = body.getReader();
  let received = 0;
  let isOk = true;

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;

    received += value.byteLength;

    if (received > MAX_BYTES) {
      await reader.cancel();
      isOk = false;
    }
  }

  return isOk;
}
