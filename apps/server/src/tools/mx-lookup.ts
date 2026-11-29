// The free MX lookup (POST /v1/tools/mx-lookup). DNS only: the MX records
// by priority and who runs them, read from the MX host names by the shared
// provider list (src/leads/verify/providers.ts).

import type { ToolMxLookupResponse } from '@nvoke/shared';
import { lookupMx, systemDns, type DnsLike } from '../leads/verify/mx.js';
import { registrableDomain } from '../leads/verify/pacing.js';
import { mailProvider } from '../leads/verify/providers.js';

type Provider = ToolMxLookupResponse['provider'];
/** Who runs one MX host: a known provider, the domain itself, or unknown. */
export function providerOf(host: string, domain: string): Provider {
  const known = mailProvider(host);
  if (known) return known;
  if (registrableDomain(host.toLowerCase().replace(/\.$/, '')) === registrableDomain(domain)) return { name: 'Self hosted', kind: 'self_hosted' };
  return { name: null, kind: 'unknown' };
}

export async function mxLookup(domain: string, dns: DnsLike = systemDns()): Promise<ToolMxLookupResponse> {
  const none = { name: null, kind: 'unknown' as const };
  const mx = await lookupMx(domain, dns);
  if (mx.kind === 'none') return { domain, status: 'none', records: [], provider: none };
  if (mx.kind === 'null_mx') return { domain, status: 'null_mx', records: [], provider: none };
  if (mx.kind === 'error') return { domain, status: 'dns_error', records: [], provider: none };
  if (mx.implicit) return { domain, status: 'implicit', records: [{ host: domain, priority: 0 }], provider: providerOf(domain, domain) };

  // lookupMx drops the priorities; the second lookup is answered by the resolver's cache.
  const raw = await dns.resolveMx(domain).catch(() => []);
  const priority = new Map(raw.map((r) => [r.exchange.toLowerCase().replace(/\.$/, ''), r.priority]));
  const records = mx.hosts.map((host) => ({ host, priority: priority.get(host) ?? 0 }));
  // The provider of the preferred host; a gateway listed first hides the mailboxes behind it.
  return { domain, status: 'ok', records, provider: providerOf(mx.hosts[0]!, domain) };
}
