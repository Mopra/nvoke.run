// Email format pages (docs/spec/email-format-pages.md): the pattern a
// company builds its people's addresses with, derived from addresses nvoke
// already holds. Only patterns, counts, role inboxes and the mail provider
// leave this file. Never a person's address or name: examples use the
// placeholder Jane Doe.
//
// Evidence is the rule the people step learns a domain's pattern from
// (worker/people-job.ts): a personal address on the company's own domain
// whose owner was printed on a page (person_id set, first and last name
// known), found on a page or confirmed valid by the mail server. Names read
// from the address itself never count, or every address would agree with
// itself. A domain gets a page only when its dominant pattern is backed by
// MIN_SUPPORT distinct addresses and MIN_SHARE of all of them.

import type { Sql } from 'postgres';
import type { EmailFormatProvider, EmailFormatResponse, EmailFormatSummary } from '@nvoke/shared';
import { domainHash, suppressedAddresses } from '../leads/suppression.js';
import { isWebmailDomain, registrableDomain } from '../leads/domain.js';
import { applyPattern, firstNameParts, inferPattern, isRoleLocal, lastNameParts, PATTERN_PRIOR, type PatternId } from '../leads/patterns.js';
import { lookupMx, type DnsLike } from '../leads/verify/mx.js';

/** Distinct addresses that must follow the dominant pattern. */
export const MIN_SUPPORT = 3;
/** Share of a domain's known addresses that must follow it: two in three. */
export const MIN_SHARE = 2 / 3;
/** Related domains on a page. */
export const RELATED = 8;
/** Role inboxes on a page. */
export const MAX_ROLES = 10;
/** Domains in the index, best evidence first. */
export const MAX_INDEX = 5_000;

const INDEX_TTL_MS = 60 * 60_000;
const PROVIDER_TTL_MS = 24 * 60 * 60_000;

export interface Evidence {
  address: string;
  firstName: string;
  lastName: string;
  seenAt: Date;
}

export interface DomainFormat {
  domain: string;
  pattern: PatternId;
  support: number;
  total: number;
  share: number;
  /** Other patterns, most common first. Addresses no pattern explains are left out (they still count in total). */
  others: { pattern: PatternId; count: number }[];
  /** `YYYY-MM` of the newest address. */
  lastSeen: string;
}

/** The placeholder person's address under a pattern: jane.doe@stripe.com. */
export function patternExample(pattern: PatternId, domain: string): string {
  return `${applyPattern(pattern, 'jane', 'doe') ?? 'jane'}@${domain}`;
}

/** Whether a known person's local part is one `pattern` can give, in any usual spelling. */
function fits(e: Evidence, local: string, pattern: PatternId): boolean {
  for (const first of firstNameParts(e.firstName)) {
    for (const last of lastNameParts(e.lastName)) if (applyPattern(pattern, first, last) === local) return true;
  }
  return false;
}

const month = (d: Date) => d.toISOString().slice(0, 7);

/** The domain's pattern from its evidence, or null when nothing explains any address. */
export function formatFor(domain: string, evidence: Evidence[]): DomainFormat | null {
  // One row per address: the same person turns up in many searches.
  const byAddress = new Map<string, Evidence>();
  for (const e of evidence) {
    const address = e.address.toLowerCase();
    if (!address.endsWith(`@${domain}`)) continue;
    const prev = byAddress.get(address);
    if (!prev || prev.seenAt < e.seenAt) byAddress.set(address, { ...e, address });
  }
  const rows = [...byAddress.values()];
  const pairs = rows.map((e) => ({ local: e.address.split('@')[0] ?? '', firstName: e.firstName, lastName: e.lastName }));
  const best = inferPattern(pairs);
  if (!best) return null;

  const others = new Map<PatternId, number>();
  for (const e of rows) {
    const local = e.address.split('@')[0] ?? '';
    if (fits(e, local, best.pattern)) continue;
    const other = PATTERN_PRIOR.find((p) => fits(e, local, p));
    if (other) others.set(other, (others.get(other) ?? 0) + 1);
  }
  const newest = rows.reduce((a, b) => (a.seenAt > b.seenAt ? a : b));
  return {
    domain,
    pattern: best.pattern,
    support: best.support,
    total: best.total,
    share: best.support / best.total,
    others: [...others.entries()]
      .sort((a, b) => b[1] - a[1] || PATTERN_PRIOR.indexOf(a[0]) - PATTERN_PRIOR.indexOf(b[0]))
      .map(([pattern, count]) => ({ pattern, count })),
    lastSeen: month(newest.seenAt),
  };
}

/** Enough evidence for a public page. */
export function isMature(f: DomainFormat): boolean {
  return f.support >= MIN_SUPPORT && f.share >= MIN_SHARE;
}

/** Mail providers by the registrable domain of the first MX host. */
const PROVIDERS: Record<string, string> = {
  'google.com': 'Google Workspace',
  'googlemail.com': 'Google Workspace',
  'outlook.com': 'Microsoft 365',
  'pphosted.com': 'Proofpoint',
  'ppe-hosted.com': 'Proofpoint',
  'mimecast.com': 'Mimecast',
  'mimecast.co.za': 'Mimecast',
  'iphmx.com': 'Cisco Secure Email',
  'barracudanetworks.com': 'Barracuda',
  'zoho.com': 'Zoho Mail',
  'zoho.eu': 'Zoho Mail',
  'messagingengine.com': 'Fastmail',
  'secureserver.net': 'GoDaddy',
  'protonmail.ch': 'Proton Mail',
  'icloud.com': 'iCloud Mail',
  'yandex.net': 'Yandex 360',
  'ovh.net': 'OVHcloud',
  'one.com': 'One.com',
  'hostinger.com': 'Hostinger',
  'titan.email': 'Titan',
  'amazonaws.com': 'Amazon SES',
  'mailgun.org': 'Mailgun',
  'sendgrid.net': 'SendGrid',
  'trendmicro.com': 'Trend Micro',
  'trendmicro.eu': 'Trend Micro',
  'sophos.com': 'Sophos',
  'hornetsecurity.com': 'Hornetsecurity',
  'forcepoint.com': 'Forcepoint',
  'mailcontrol.com': 'Forcepoint',
  'fireeyecloud.com': 'Trellix',
  'arsmtp.com': 'Proofpoint Essentials',
  'antispamcloud.com': 'SpamExperts',
};

/** The provider behind an MX host; a host on the company's own domain is its own server. */
export function providerFor(mxHost: string, domain: string): EmailFormatProvider {
  const host = mxHost.toLowerCase().replace(/\.$/, '');
  const mxDomain = registrableDomain(host);
  if (host.endsWith('.mx.microsoft')) return { name: 'Microsoft 365', mxDomain: 'microsoft' };
  const name = PROVIDERS[mxDomain] ?? (mxDomain === registrableDomain(domain) ? 'Own mail server' : mxDomain);
  return { name, mxDomain };
}

export interface EmailFormatsOptions {
  getSql: () => Sql;
  dns: DnsLike;
  now?: () => Date;
}

interface Entry {
  format: DomainFormat;
  provider: EmailFormatProvider | null;
}

interface Snapshot {
  at: number;
  entries: Entry[];
  byDomain: Map<string, Entry>;
}

/** The index and the pages, from one evidence query cached for an hour. */
export function createEmailFormats(opts: EmailFormatsOptions) {
  const now = opts.now ?? (() => new Date());
  let cache: Snapshot | null = null;
  let building: Promise<Snapshot> | null = null;
  const providers = new Map<string, { at: number; provider: EmailFormatProvider | null }>();

  async function provider(sql: Sql, domain: string): Promise<EmailFormatProvider | null> {
    const hit = providers.get(domain);
    if (hit && now().getTime() - hit.at < PROVIDER_TTL_MS) return hit.provider;
    // The verifier's cache first, DNS when it has nothing.
    const [row] = await sql<{ mx_host: string }[]>`
      select mx_host from email_checks
      where split_part(address, '@', 2) = ${domain} and mx_host is not null
      order by checked_at desc limit 1
    `;
    let host = row?.mx_host ?? null;
    if (!host) {
      const mx = await lookupMx(domain, opts.dns).catch(() => null);
      host = mx?.kind === 'ok' && !mx.implicit ? (mx.hosts[0] ?? null) : null;
    }
    const found = host ? providerFor(host, domain) : null;
    providers.set(domain, { at: now().getTime(), provider: found });
    return found;
  }

  async function build(): Promise<Snapshot> {
    const sql = opts.getSql();
    const rows = await sql<{ domain: string; address: string; first_name: string; last_name: string; seen_at: Date }[]>`
      select c.domain, e.address, e.first_name, e.last_name, max(e.created_at) as seen_at
      from emails e join companies c on c.id = e.company_id
      where e.kind = 'personal'
        and e.person_id is not null and e.first_name is not null and e.last_name is not null and e.last_name <> ''
        and (e.found_via is distinct from 'pattern' or e.verification = 'valid')
        and split_part(e.address, '@', 2) = c.domain
        and c.domain in (
          select c2.domain from emails e2 join companies c2 on c2.id = e2.company_id
          where e2.kind = 'personal' and e2.person_id is not null and split_part(e2.address, '@', 2) = c2.domain
          group by c2.domain having count(distinct e2.address) >= ${MIN_SUPPORT}
        )
      group by c.domain, e.address, e.first_name, e.last_name
    `;
    const byDomain = new Map<string, Evidence[]>();
    for (const r of rows) {
      if (isWebmailDomain(r.domain)) continue;
      const list = byDomain.get(r.domain) ?? [];
      list.push({ address: r.address, firstName: r.first_name, lastName: r.last_name, seenAt: new Date(r.seen_at) });
      byDomain.set(r.domain, list);
    }
    const formats: DomainFormat[] = [];
    for (const [domain, evidence] of byDomain) {
      const f = formatFor(domain, evidence);
      if (f && isMature(f)) formats.push(f);
    }
    formats.sort((a, b) => b.support - a.support || b.share - a.share || a.domain.localeCompare(b.domain));
    const top = formats.slice(0, MAX_INDEX);
    const entries: Entry[] = [];
    // A few DNS lookups at once; the cache keeps later builds cheap.
    for (let i = 0; i < top.length; i += 8) {
      const chunk = top.slice(i, i + 8);
      const found = await Promise.all(chunk.map((f) => provider(sql, f.domain)));
      chunk.forEach((format, j) => entries.push({ format, provider: found[j] ?? null }));
    }
    return { at: now().getTime(), entries, byDomain: new Map(entries.map((e) => [e.format.domain, e])) };
  }

  async function load(): Promise<Snapshot> {
    if (cache && now().getTime() - cache.at < INDEX_TTL_MS) return cache;
    building ??= build().finally(() => {
      building = null;
    });
    cache = await building;
    return cache;
  }

  /** The entries minus every domain opted out since the cache was built. Checked on every call. */
  async function visible(sql: Sql, entries: Entry[]): Promise<Entry[]> {
    if (entries.length === 0) return entries;
    const hashes = new Map(entries.map((e) => [domainHash(e.format.domain), e.format.domain]));
    const rows = await sql<{ hash: string }[]>`select hash from suppressions where hash in ${sql([...hashes.keys()])}`;
    const out = new Set(rows.map((r) => hashes.get(r.hash)));
    return entries.filter((e) => !out.has(e.format.domain));
  }

  const summary = (e: Entry): EmailFormatSummary => ({
    domain: e.format.domain,
    pattern: e.format.pattern,
    example: patternExample(e.format.pattern, e.format.domain),
    support: e.format.support,
    share: e.format.share,
    provider: e.provider?.name ?? null,
    lastSeen: e.format.lastSeen,
  });

  return {
    async index(): Promise<EmailFormatSummary[]> {
      const { entries } = await load();
      return (await visible(opts.getSql(), entries)).map(summary);
    },

    /** One domain's page, or null below the threshold, opted out or unknown. */
    async page(domain: string): Promise<EmailFormatResponse | null> {
      const sql = opts.getSql();
      const { entries, byDomain } = await load();
      const entry = byDomain.get(domain);
      if (!entry) return null;
      const all = await visible(sql, entries);
      if (!all.some((e) => e.format.domain === domain)) return null;
      const f = entry.format;

      // Generic company inboxes only, checked again here: never a person's.
      const roleRows = await sql<{ address: string }[]>`
        select address from domain_emails where domain = ${domain} order by address
      `;
      const roles = roleRows
        .map((r) => r.address.toLowerCase())
        .filter((a) => a.endsWith(`@${domain}`) && isRoleLocal(a.split('@')[0] ?? ''));
      const blocked = await suppressedAddresses(sql, roles);

      // The newest verdict on the domain says whether its server takes any address.
      const [check] = await sql<{ verification: string }[]>`
        select e.verification from emails e join companies c on c.id = e.company_id
        where c.domain = ${domain} and split_part(e.address, '@', 2) = ${domain}
          and e.verification in ('valid', 'invalid', 'catch_all') and e.checked_at is not null
        order by e.checked_at desc limit 1
      `;

      const same = (e: Entry) => e.format.domain !== domain;
      const related = [
        ...all.filter((e) => same(e) && entry.provider && e.provider?.name === entry.provider.name),
        ...all.filter((e) => same(e) && e.format.pattern === f.pattern),
        ...all.filter(same),
      ];
      const seen = new Set<string>();
      const picked = related.filter((e) => !seen.has(e.format.domain) && seen.add(e.format.domain)).slice(0, RELATED);

      return {
        domain,
        pattern: { pattern: f.pattern, example: patternExample(f.pattern, domain), count: f.support },
        total: f.total,
        share: f.share,
        others: f.others.map((o) => ({ pattern: o.pattern, example: patternExample(o.pattern, domain), count: o.count })),
        roles: [...new Set(roles.filter((a) => !blocked.has(a)))].slice(0, MAX_ROLES),
        provider: entry.provider,
        catchAll: check ? check.verification === 'catch_all' : null,
        lastSeen: f.lastSeen,
        related: picked.map(summary),
      };
    },
  };
}

export type EmailFormats = ReturnType<typeof createEmailFormats>;
