# @doublestd/fetch

Node.js has `fetch`, but no `fetch` that's safe to call with a URL from a user or another
untrusted source. Point plain `fetch` at one and it will happily request your cloud metadata
endpoint or an internal service. `safeFetch` is that missing `fetch`:

- Resolves DNS first, rejects private/local addresses, and connects to the resolved IP, so DNS rebinding can't swap the target.
- Fetches only `http:` and `https:` URLs. Node's `fetch` also reads `data:` and `blob:` URLs; `safeFetch` refuses them with a `ProtocolError` (see [URL schemes](#url-schemes-only-http-and-https)).
- Follows redirects manually and checks every hop. Drops `Authorization` and `Cookie` on cross-origin redirects.
- Limits the response body size, the request time, and the number of redirects.
- Returns errors as values instead of throwing them.
- Optionally validates a JSON response with any [Standard Schema](https://standardschema.dev) library (zod, valibot, arktype, ...).

## Install

```sh
npm install @doublestd/fetch
```

Ships ESM and CommonJS builds with type definitions.

## Usage

```ts
import { safeFetch, safeUrl } from "@doublestd/fetch";

const res = await safeFetch(safeUrl`https://example.com/users/${userId}`);
if (res instanceof Error) {
  // ProtocolError | LocalAddressError | HeaderError | RedirectError | BodySizeError
  return;
}
const text = await res.text();
```

`res.url` is the final URL with its original hostname, not the pinned IP. So you can still run domain checks on it.

### Validating JSON responses

Pass a Standard Schema as `jsonValidateSchema`. You get back `{ response, data }`, and `data` has the schema's output type.

```ts
import { safeFetch, safeUrl, ValidationError } from "@doublestd/fetch";
import { z } from "zod";

const res = await safeFetch(safeUrl`https://api.example.com/items/${id}`, undefined, {
  jsonValidateSchema: z.object({ id: z.number(), name: z.string() }),
});
if (res instanceof ValidationError) {
  console.error(res.issues); // Standard Schema issues
  return;
}
if (res instanceof Error) return;

res.data.name; // string
res.response.status; // the body has already been read
```

If the body isn't valid JSON, you also get a `ValidationError`.

### Building URLs

`safeFetch` only takes a `SafeUrl`, which is a branded string. There are two ways to get one:

```ts
import { safeUrl, validateSafeUrl } from "@doublestd/fetch";

// Template literal: every interpolated value is passed through encodeURIComponent,
// so it can't inject path segments, query parameters or a different host.
const a = safeUrl`https://example.com/search?q=${query}`;

// A raw string from outside: returns null unless it's a valid http(s) URL.
const b = validateSafeUrl(input);
if (b === null) return;
```

Don't cast a string with `as SafeUrl`. It skips the validation.

### URL schemes: only `http:` and `https:`

Node's own `fetch` reads more than HTTP. Following the WHATWG Fetch Standard, it also handles
`data:` and `blob:` URLs. **`safeFetch` doesn't: it accepts `http:` and `https:` only.**

| Scheme             | Node's `fetch`                            | `safeFetch`                     |
| ------------------ | ----------------------------------------- | ------------------------------- |
| `http:` / `https:` | Fetched over the network                  | Fetched, with every guard above |
| `data:`            | Returns the data embedded in the URL      | `ProtocolError`                 |
| `blob:`            | Reads a `Blob` registered in this process | `ProtocolError`                 |
| `about:`, `file:`  | Network error (not implemented in Node)   | `ProtocolError`                 |
| Anything else      | Network error                             | `ProtocolError`                 |

Why `data:` and `blob:` are refused, even though Node supports them:

- **`data:`** never touches the network, but the URL _is_ the response, so whoever controls the
  URL controls the body your code treats as fetched content. It would also skip the DNS and address
  checks entirely, since there is no host.
- **`blob:`** reads a `Blob` that some code in your process registered with
  `URL.createObjectURL()`. An untrusted URL that names one would read that memory through your
  server, the in-process version of SSRF. Node has no origin check for `blob:` URLs.

The scheme is checked before anything else, so no DNS lookup or request happens. Note that the
`safeUrl` template doesn't check the scheme of its literal part (`validateSafeUrl` does), so
`` safeUrl`data:...` `` builds a `SafeUrl` that `safeFetch` then refuses with `ProtocolError`.
Redirects to any scheme other than `http:` or `https:` are refused too, with `HeaderError`, as the
Fetch Standard requires.

If you need the contents of a `data:` URL or a `Blob` you created yourself, read it directly
(`await blob.text()`, `Buffer.from(base64, "base64")`) instead of going through a URL.

## API

### `safeFetch(input, init?, options?)`

| Parameter | Type                                        | Description                                                               |
| --------- | ------------------------------------------- | ------------------------------------------------------------------------- |
| `input`   | `SafeUrl`                                   | The URL to fetch.                                                         |
| `init`    | `RequestInit`                               | Standard `fetch` options. `redirect` and `signal` are set by `safeFetch`. |
| `options` | `{ jsonValidateSchema?: StandardSchemaV1 }` | Validates the JSON body when a schema is set.                             |

Returns a `Response`, or `{ response, data }` when `jsonValidateSchema` is set. On failure it returns one of these errors:

| Error               | When                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `ProtocolError`     | The URL isn't `http:` or `https:`, such as a `data:` or `blob:` URL that Node's `fetch` would accept.        |
| `LocalAddressError` | The URL or a redirect hop points to a private/local address.                                                 |
| `HeaderError`       | A redirect has no `Location` header, an invalid one, or points to a non-http(s) URL.                         |
| `RedirectError`     | There are more than `DEFAULT_MAX_REDIRECT` redirects.                                                        |
| `BodySizeError`     | The response body is larger than `MAX_BYTES`.                                                                |
| `ValidationError`   | `jsonValidateSchema` is set and the body isn't JSON or doesn't match the schema. `issues` holds the details. |

### Limits

| Constant               | Value             |
| ---------------------- | ----------------- |
| `DEFAULT_TIMEOUT`      | 10 seconds        |
| `DEFAULT_MAX_REDIRECT` | 10 redirects      |
| `MAX_BYTES`            | 1 MiB (body size) |

### Helpers

- `isLocalUrl(url)`: `true` if the URL points to a local address. That's `localhost`, a private IP literal, or a hostname that resolves to a private IP.
- `isLocalIPv4(host)` / `isLocalIPv6(addr)`: `true` if the IP literal is in a private or reserved range. `isLocalIPv6` also checks IPv4 addresses embedded in IPv6 (mapped, NAT64, 6to4), and returns `true` for malformed input.
- `isLocalHostname(hostname)`: `true` if any of the hostname's A/AAAA records is private.
- `resolveHostnameToSafeIp(hostname)`: returns one public IP for the hostname, or `null` if any record is private or the lookup fails.
- `isHttpProtocol(url)`: `true` for `http:` and `https:` URLs, the only schemes `safeFetch` accepts.
- `isValidSize(response)`: `false` if the response body is larger than `MAX_BYTES`.

## Runtime support

For HTTPS, `safeFetch` connects to the resolved IP. It sends the original hostname through the `tls.serverName` option of `fetch`, which only Bun supports. Node's `fetch` ignores this option, so on Node HTTPS requests to a hostname are expected to fail certificate validation. Plain HTTP and requests to IP literals don't use this option.

## If Node.js adds it

doublestd fills gaps in Node.js. If Node.js ships an official API that does the same job as a
function in this package, that function may be deprecated and then removed from `@doublestd/fetch` in a
later major version, with the changelog pointing to the built-in replacement.
