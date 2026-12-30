import type { StandardSchemaV1 } from "@standard-schema/spec";

import { resolveHostnameToSafeIp } from "./dns";
import { BodySizeError } from "./Error/BodySizeError";
import { HeaderError } from "./Error/HeaderError";
import { LocalAddressError } from "./Error/LocalAddressError";
import { ProtocolError } from "./Error/ProtocolError";
import { RedirectError } from "./Error/RedirectError";
import { ValidationError } from "./Error/ValidationError";
import { DEFAULT_MAX_REDIRECT } from "./redirect";
import type { SafeUrl } from "./safeurl";
import { isValidSize } from "./size";
import { DEFAULT_TIMEOUT } from "./timeout";
import { isHttpProtocol, isLocalIPv4, isLocalIPv6 } from "./url";

/** Options for {@link safeFetch}. */
export type SafeFetchOptions<S extends StandardSchemaV1 = StandardSchemaV1> = {
  /**
   * A Standard Schema (zod, valibot, arktype, ...) the JSON response body is
   * validated against. When set, `safeFetch` resolves to
   * `{ response, data }` instead of the bare `Response`.
   */
  jsonValidateSchema?: S;
};

/** Result of {@link safeFetch} when `jsonValidateSchema` is given. */
export type SafeFetchResult<S extends StandardSchemaV1> = {
  /** The final response; its body has already been consumed. */
  response: Response;
  /** The response body parsed as JSON and validated by the schema. */
  data: StandardSchemaV1.InferOutput<S>;
};

type SafeFetchError =
  | ProtocolError
  | LocalAddressError
  | HeaderError
  | RedirectError
  | BodySizeError;

type PinnedRequest = {
  url: string;
  init: RequestInit;
};

// Resolves the hostname to a pinned IP up front (fetch() never re-resolves DNS, closing
// the rebinding window) while preserving the original Host header and TLS SNI so the
// pinned request still routes to the right virtual host.
async function resolveToPinnedUrl(
  url: string,
  init: RequestInit,
): Promise<PinnedRequest | LocalAddressError> {
  const urlObj = new URL(url);
  const { hostname, host, protocol } = urlObj;

  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    return new LocalAddressError(`${url} is local address.`);
  }

  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    if (isLocalIPv6(hostname.slice(1, -1))) {
      return new LocalAddressError(`${url} is local address.`);
    }
    return { url, init };
  }

  if (/^\d/.test(hostname)) {
    if (isLocalIPv4(hostname)) {
      return new LocalAddressError(`${url} is local address.`);
    }
    return { url, init };
  }

  const resolvedIp = await resolveHostnameToSafeIp(hostname);
  if (resolvedIp === null) {
    return new LocalAddressError(`${url} is local address.`);
  }

  const pinnedUrlObj = new URL(url);
  // URL.hostname requires IPv6 literals to be wrapped in brackets;
  // assigning a raw IPv6 like "2001:db8::1" is silently ignored.
  pinnedUrlObj.hostname = resolvedIp.includes(":") ? `[${resolvedIp}]` : resolvedIp;

  const headers = new Headers(init.headers);
  headers.set("Host", host);

  // `tls.serverName` is a Bun extension to fetch. Node's fetch ignores it, so there an
  // HTTPS request to the pinned IP fails certificate validation (see the README).
  const pinnedInit: RequestInit & { tls?: { serverName: string } } = {
    ...init,
    headers,
    ...(protocol === "https:" ? { tls: { serverName: hostname } } : {}),
  };

  return { url: pinnedUrlObj.href, init: pinnedInit };
}

/**
 * SSRF-safe `fetch` wrapper: resolves and pins DNS before connecting,
 * rejects private/local IPs, caps the response body size, and follows
 * redirects manually — stripping `Authorization`/`Cookie` on cross-origin
 * hops — up to {@link DEFAULT_MAX_REDIRECT} hops.
 *
 * @param input - A {@link SafeUrl} to fetch.
 * @param init - Standard `fetch` options.
 * @param options - See {@link SafeFetchOptions}.
 * @returns The final `Response` — its `.url` reflects the original
 * hostname, not the pinned IP — or `{ response, data }` when
 * `options.jsonValidateSchema` is set, or:
 * - {@link ProtocolError} if `input` isn't an http(s) URL. Node's `fetch` also reads
 *   `data:` and `blob:` URLs; `safeFetch` doesn't.
 * - {@link LocalAddressError} if any hop resolves to a private/local IP.
 * - {@link HeaderError} if a redirect response is missing its `Location`
 *   header, the header isn't a parseable URL, or the redirect target isn't
 *   an http(s) URL.
 * - {@link RedirectError} if the redirect chain exceeds {@link DEFAULT_MAX_REDIRECT}.
 * - {@link BodySizeError} if the response body exceeds the size limit.
 * - {@link ValidationError} if `options.jsonValidateSchema` is set and the body isn't
 *   JSON or fails validation.
 *
 * @example
 * const res = await safeFetch(safeUrl`https://example.com/${path}`);
 * if (res instanceof Error) return;
 * const text = await res.text();
 *
 * @example
 * const res = await safeFetch(safeUrl`https://example.com/api`, undefined, { jsonValidateSchema: z.object({ id: z.number() }) });
 * if (res instanceof Error) return;
 * res.data.id;
 */
export async function safeFetch<S extends StandardSchemaV1>(
  input: SafeUrl,
  init: RequestInit | undefined,
  options: SafeFetchOptions<S> & { jsonValidateSchema: S },
): Promise<SafeFetchResult<S> | SafeFetchError | ValidationError>;
export async function safeFetch(
  input: SafeUrl,
  init?: RequestInit,
  options?: SafeFetchOptions,
): Promise<Response | SafeFetchError>;
export async function safeFetch(
  input: SafeUrl,
  init?: RequestInit,
  options?: SafeFetchOptions,
): Promise<Response | SafeFetchResult<StandardSchemaV1> | SafeFetchError | ValidationError> {
  const response = await fetchFollowingRedirects(input, init ?? {});
  if (response instanceof Error || options?.jsonValidateSchema === undefined) return response;

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return new ValidationError([{ message: "Response body is not valid JSON." }]);
  }

  const result = await options.jsonValidateSchema["~standard"].validate(body);
  if (result.issues) return new ValidationError(result.issues);

  return { response, data: result.value };
}

async function fetchFollowingRedirects(
  input: string,
  init: RequestInit,
): Promise<Response | SafeFetchError> {
  // `safeUrl` doesn't check the scheme, and Node's fetch would read data: and blob: URLs.
  if (!(await isHttpProtocol(input))) {
    return new ProtocolError(`${URL.parse(input)?.protocol ?? input} is not allowed.`);
  }

  let reqUrl = input;
  let currentInit = init;
  let redirectCount = 0;
  let response: Response;

  while (true) {
    const pinned = await resolveToPinnedUrl(reqUrl, currentInit);
    if (pinned instanceof LocalAddressError) return pinned;

    response = await fetch(pinned.url, {
      ...pinned.init,
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT),
      redirect: "manual",
    });

    if (!(await isValidSize(response.clone()))) {
      return new BodySizeError("Body size Error");
    }

    const isRedirect = response.status >= 300 && response.status < 400 && response.status !== 304;
    const location = response.headers.get("location");

    if (isRedirect) {
      if (location === null) {
        return new HeaderError("location is not found.");
      }

      let url: URL;
      try {
        url = new URL(location, reqUrl);
      } catch {
        return new HeaderError(`${location} is invalid.`);
      }

      if (!(await isHttpProtocol(url))) {
        return new HeaderError(`${url.protocol} is not allowed.`);
      }

      if (new URL(reqUrl).origin !== url.origin) {
        const headers = new Headers(currentInit.headers);
        headers.delete("authorization");
        headers.delete("cookie");
        currentInit = { ...currentInit, headers };
      }

      reqUrl = url.href;
      redirectCount += 1;
    } else {
      // Expose the original hostname URL via response.url rather than the pinned IP URL,
      // so callers can perform domain-based checks correctly.
      const finalUrl = reqUrl;
      return new Proxy(response, {
        get(target, prop) {
          if (prop === "url") return finalUrl;
          // Always use target as receiver so native class private fields (#state etc.) resolve correctly.
          const value = Reflect.get(target, prop, target);
          return typeof value === "function" ? value.bind(target) : value;
        },
      }) as Response;
    }

    if (redirectCount > DEFAULT_MAX_REDIRECT) {
      return new RedirectError(`Redirect count is over ${DEFAULT_MAX_REDIRECT}`);
    }
  }
}
