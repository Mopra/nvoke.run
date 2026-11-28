// The free disposable email checker (POST /v1/tools/disposable). No SMTP:
// the domain against the disposable lists the verifier uses, the mail
// server's own domain against the same lists (a throwaway service on a fresh
// domain still points at its known mail servers), the free mailbox providers,
// the typo list and the MX records.

import type { ToolDisposableResponse } from '@nvoke/shared';
import { isWebmailDomain, normalizeDomain } from '../leads/domain.js';
import { normalizeEmail, domainOf } from '../leads/extract.js';
import { isDisposableDomain, isParkedMx, isTypoDomain } from '../leads/verify/index.js';
import { lookupMx, systemDns, type DnsLike } from '../leads/verify/mx.js';
import { registrableDomain } from '../leads/verify/pacing.js';

type Mx = ToolDisposableResponse['mx'];

/** The domain of an address or a bare domain, or null when it is neither. */
export function disposableTarget(input: string): { input: string; domain: string } | null {
  const raw = input.trim().toLowerCase();
  if (raw.includes('@')) {
    const address = normalizeEmail(raw);
    return address ? { input: address, domain: domainOf(address) } : null;
  }
  const domain = normalizeDomain(raw);
  return domain ? { input: domain, domain } : null;
}

async function readMx(domain: string, dns: DnsLike): Promise<Mx> {
  const mx = await lookupMx(domain, dns);
  if (mx.kind === 'none') return { status: 'none', hosts: [] };
  if (mx.kind === 'null_mx') return { status: 'null_mx', hosts: [] };
  if (mx.kind === 'error') return { status: 'dns_error', hosts: [] };
  if (mx.hosts.some(isParkedMx)) return { status: 'parked', hosts: mx.hosts };
  return { status: mx.implicit ? 'implicit' : 'ok', hosts: mx.hosts };
}

export async function checkDisposable(input: string, dns: DnsLike = systemDns()): Promise<ToolDisposableResponse> {
  const target = disposableTarget(input);
  if (!target) return { input: input.trim().toLowerCase(), domain: '', verdict: 'invalid', listed: null, mx: { status: 'none', hosts: [] } };
  const { domain } = target;
  if (isTypoDomain(domain)) return { ...target, verdict: 'typo', listed: null, mx: { status: 'none', hosts: [] } };

  const mx = await readMx(domain, dns);
  if (isDisposableDomain(domain)) return { ...target, verdict: 'disposable', listed: 'domain', mx };
  // The mail server's domain on the list, unless that is a big provider (custom domains on Gmail are not throwaway).
  const mxListed = mx.hosts.some((h) => {
    const site = registrableDomain(h);
    return site !== registrableDomain(domain) && !isWebmailDomain(site) && isDisposableDomain(site);
  });
  if (mxListed) return { ...target, verdict: 'disposable', listed: 'mx', mx };
  if (mx.status === 'none' || mx.status === 'null_mx' || mx.status === 'parked') return { ...target, verdict: 'no_mail', listed: null, mx };
  return { ...target, verdict: isWebmailDomain(domain) ? 'free' : 'business', listed: null, mx };
}
