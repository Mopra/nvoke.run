// The free MX lookup (POST /v1/tools/mx-lookup). DNS only: the MX records
// by priority and who runs them, read from the MX host names. A security
// gateway (Mimecast, Proofpoint) in front of the mailboxes is named as such;
// the mailbox provider behind it is not visible in DNS.

import type { ToolMxLookupResponse } from '@nvoke/shared';
import { lookupMx, systemDns, type DnsLike } from '../leads/verify/mx.js';
import { registrableDomain } from '../leads/verify/pacing.js';

type Provider = ToolMxLookupResponse['provider'];
type Kind = Provider['kind'];

/** MX host suffixes and who they belong to. Longest match wins, so list specific suffixes freely. */
const PROVIDERS: Array<[suffix: string, name: string, kind: Kind]> = [
  ['aspmx.l.google.com', 'Google Workspace', 'mailbox'],
  ['google.com', 'Google Workspace', 'mailbox'],
  ['googlemail.com', 'Google Workspace', 'mailbox'],
  ['mail.protection.outlook.com', 'Microsoft 365', 'mailbox'],
  ['mx.microsoft', 'Microsoft 365', 'mailbox'],
  ['olc.protection.outlook.com', 'Outlook.com', 'mailbox'],
  ['outlook.com', 'Microsoft 365', 'mailbox'],
  ['zoho.com', 'Zoho Mail', 'mailbox'],
  ['zoho.eu', 'Zoho Mail', 'mailbox'],
  ['zoho.in', 'Zoho Mail', 'mailbox'],
  ['zoho.com.au', 'Zoho Mail', 'mailbox'],
  ['zohomail.com', 'Zoho Mail', 'mailbox'],
  ['protonmail.ch', 'Proton Mail', 'mailbox'],
  ['proton.ch', 'Proton Mail', 'mailbox'],
  ['messagingengine.com', 'Fastmail', 'mailbox'],
  ['icloud.com', 'iCloud Mail', 'mailbox'],
  ['yahoodns.net', 'Yahoo Mail', 'mailbox'],
  ['yandex.net', 'Yandex Mail', 'mailbox'],
  ['yandex.ru', 'Yandex Mail', 'mailbox'],
  ['mail.ru', 'Mail.ru', 'mailbox'],
  ['qq.com', 'Tencent Exmail', 'mailbox'],
  ['tutanota.de', 'Tuta', 'mailbox'],
  ['mailbox.org', 'mailbox.org', 'mailbox'],
  ['migadu.com', 'Migadu', 'mailbox'],
  ['titan.email', 'Titan', 'mailbox'],
  ['secureserver.net', 'GoDaddy', 'mailbox'],
  ['privateemail.com', 'Namecheap Private Email', 'mailbox'],
  ['emailsrvr.com', 'Rackspace Email', 'mailbox'],
  ['ionos.com', 'IONOS', 'mailbox'],
  ['ionos.de', 'IONOS', 'mailbox'],
  ['ionos.co.uk', 'IONOS', 'mailbox'],
  ['kundenserver.de', 'IONOS', 'mailbox'],
  ['1and1.com', 'IONOS', 'mailbox'],
  ['rzone.de', 'Strato', 'mailbox'],
  ['ovh.net', 'OVHcloud', 'mailbox'],
  ['gandi.net', 'Gandi', 'mailbox'],
  ['one.com', 'one.com', 'mailbox'],
  ['simply.com', 'Simply.com', 'mailbox'],
  ['hostinger.com', 'Hostinger', 'mailbox'],
  ['hostinger.in', 'Hostinger', 'mailbox'],
  ['mailspamprotection.com', 'SiteGround', 'gateway'],
  ['awsapps.com', 'Amazon WorkMail', 'mailbox'],
  ['amazonaws.com', 'Amazon SES or WorkMail', 'mailbox'],
  ['mimecast.com', 'Mimecast', 'gateway'],
  ['mimecast.co.za', 'Mimecast', 'gateway'],
  ['pphosted.com', 'Proofpoint', 'gateway'],
  ['ppe-hosted.com', 'Proofpoint Essentials', 'gateway'],
  ['barracudanetworks.com', 'Barracuda', 'gateway'],
  ['iphmx.com', 'Cisco Secure Email', 'gateway'],
  ['messagelabs.com', 'Symantec Email Security', 'gateway'],
  ['trendmicro.com', 'Trend Micro', 'gateway'],
  ['trendmicro.eu', 'Trend Micro', 'gateway'],
  ['sophos.com', 'Sophos Email', 'gateway'],
  ['hornetsecurity.com', 'Hornetsecurity', 'gateway'],
  ['spamexperts.com', 'SpamExperts', 'gateway'],
  ['antispamcloud.com', 'SpamExperts', 'gateway'],
  ['mx.cloudflare.net', 'Cloudflare Email Routing', 'forwarding'],
  ['improvmx.com', 'ImprovMX', 'forwarding'],
  ['forwardemail.net', 'Forward Email', 'forwarding'],
  ['mailgun.org', 'Mailgun', 'forwarding'],
  ['sendgrid.net', 'SendGrid', 'forwarding'],
];

/** Who runs one MX host: a known provider, the domain itself, or unknown. */
export function providerOf(host: string, domain: string): Provider {
  const h = host.toLowerCase().replace(/\.$/, '');
  let best: [string, string, Kind] | null = null;
  for (const entry of PROVIDERS) {
    const [suffix] = entry;
    if ((h === suffix || h.endsWith(`.${suffix}`)) && (!best || suffix.length > best[0].length)) best = entry;
  }
  if (best) return { name: best[1], kind: best[2] };
  if (registrableDomain(h) === registrableDomain(domain)) return { name: 'Self hosted', kind: 'self_hosted' };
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
