import { promises as dns } from "node:dns";

import { isLocalIPv4, isLocalIPv6 } from "./url";

/**
 * Resolves the hostname's A and AAAA records and returns true if any of
 * them is a private/reserved address. A failed lookup counts as no records.
 *
 * @example
 * await isLocalHostname("localtest.me"); // true — resolves to 127.0.0.1
 */
export async function isLocalHostname(hostname: string): Promise<boolean> {
  const [v4, v6] = await Promise.all([
    dns.resolve4(hostname).catch(() => [] as string[]),
    dns.resolve6(hostname).catch(() => [] as string[]),
  ]);

  return v4.some((ip) => isLocalIPv4(ip)) || v6.some((ip) => isLocalIPv6(ip));
}

/**
 * Resolves a hostname to one public IP to connect to directly, so the
 * address can't change between the check and the request (DNS rebinding).
 *
 * @returns The first A record, else the first AAAA record, or `null` if any
 * record is private/reserved, the lookup fails or there are no records.
 *
 * @example
 * const ip = await resolveHostnameToSafeIp("example.com");
 * if (ip === null) return; // private, or unresolvable
 */
export async function resolveHostnameToSafeIp(hostname: string): Promise<string | null> {
  const [v4, v6] = await Promise.all([
    dns.resolve4(hostname).catch(() => [] as string[]),
    dns.resolve6(hostname).catch(() => [] as string[]),
  ]);

  if (v4.some((ip) => isLocalIPv4(ip)) || v6.some((ip) => isLocalIPv6(ip))) {
    return null;
  }

  if (v4[0] !== undefined) return v4[0];
  if (v6[0] !== undefined) return v6[0];
  return null;
}
