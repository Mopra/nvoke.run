// Lead list pages (docs/spec/lead-list-pages.md): businesses nvoke found on
// OpenStreetMap, counted per trade and city across every search, distinct by
// domain. Aggregates only: the counts, a few business names with their
// domain, and the mail providers. Never an address, a person or a phone
// number, and nothing about which search found what or when.
//
// The whole index is built from one query and kept in memory for an hour;
// the site asks at most once a day per page.

import type { Sql } from 'postgres';
import type { LeadListResponse, LeadListSummary, LeadListsResponse } from '@nvoke/shared';
import { isFirstName } from '../leads/extract.js';
import { domainHash } from '../leads/suppression.js';
import { mailProvider } from '../leads/verify/pacing.js';
import { COUNTRY_NAMES, cityBySlug, cityForAddress, cityForSearchLocation, type City } from './cities.js';
import { tradeBySlug, tradeForCategory, tradeForNiche, type Trade } from './trades.js';

/** The fewest distinct businesses with a website a page needs. */
export const MIN_BUSINESSES = 10;
/** The fewest of those with a published email. A list page without emails answers nothing. */
export const MIN_WITH_EMAIL = 3;
/** Businesses on a page. */
export const SAMPLE_SIZE = 10;
/** Provider counts show only above this many checked businesses. */
export const MIN_PROVIDERS_CHECKED = 5;
const MAX_PROVIDERS = 4;
const MAX_RELATED = 8;
const TTL_MS = 60 * 60_000;

/** One company row as the query returns it. */
export interface CompanyRow {
  domain: string;
  name: string;
  category: string | null;
  location: string | null;
  kind: string;
  niche: string | null;
  searchLocation: string | null;
  hasEmail: boolean;
  verified: boolean;
  mxHost: string | null;
}

interface Business {
  domain: string;
  name: string;
  hasEmail: boolean;
  verified: boolean;
  provider: string | null;
}

interface Bucket {
  trade: Trade;
  city: City;
  businesses: Map<string, Business>;
}

export interface LeadListIndex {
  /** Qualifying pages, best data first. */
  lists: LeadListSummary[];
  pages: Map<string, LeadListResponse>;
}

const key = (trade: string, city: string) => `${trade}/${city}`;

/** Honorifics and credentials: a name with one is a person, not a business. */
const PERSON_MARKERS = new Set(['dr', 'dds', 'dmd', 'md', 'do', 'phd', 'esq', 'cpa', 'mr', 'mrs', 'ms', 'miss', 'prof', 'msc', 'bsc', 'rn', 'np', 'pa', 'od']);

/** Words that make a name a business whatever the trade. */
const BUSINESS_WORDS = new Set([
  'ltd', 'llc', 'inc', 'gmbh', 'ag', 'aps', 'as', 'ab', 'bv', 'sa', 'srl', 'sl', 'oy', 'plc', 'pty', 'co', 'company', 'corp', 'corporation',
  'group', 'center', 'centre', 'clinic', 'clinics', 'studio', 'studios', 'services', 'service', 'solutions', 'shop', 'store', 'house',
  'associates', 'partners', 'agency', 'and', '&', 'of', 'the', 'care', 'practice', 'office', 'offices', 'specialists', 'experts', 'city',
  'family', 'downtown', 'modern', 'premier', 'advanced', 'urban',
]);

/**
 * True when a name reads as a business, not a person: it has a word of its
 * trade or a business word, and no honorific or credential. "Mojgan
 * Rostamian" and "Dr Smith Dental" are left out of the sample; they still count.
 */
export function isBusinessName(name: string, trade: Trade): boolean {
  if (name.length < 2 || name.length > 80) return false;
  const words = name
    .toLowerCase()
    .split(/[^\p{L}\p{N}&]+/u)
    .filter(Boolean);
  if (words.some((w) => PERSON_MARKERS.has(w))) return false;
  // "Jane Smith Law" names its owner: a known first name anywhere is a person.
  if (words.some((w) => w.length >= 3 && isFirstName(w))) return false;
  const tradeWords = new Set(trade.words);
  return words.some((w) => tradeWords.has(w) || BUSINESS_WORDS.has(w));
}

/** The provider name a reader knows, from an MX host. */
export function providerName(mxHost: string): string {
  const p = mailProvider(mxHost);
  if (p === 'google') return 'Google Workspace';
  if (p === 'outlook') return 'Microsoft 365';
  const named: Record<string, string> = {
    'zoho.com': 'Zoho Mail',
    'zoho.eu': 'Zoho Mail',
    'secureserver.net': 'GoDaddy',
    'ionos.com': 'IONOS',
    'ionos.de': 'IONOS',
    '1and1.com': 'IONOS',
    'ovh.net': 'OVHcloud',
    'one.com': 'one.com',
    'protonmail.ch': 'Proton Mail',
    'yahoodns.net': 'Yahoo',
    'icloud.com': 'iCloud',
    'mimecast.com': 'Mimecast',
    'pphosted.com': 'Proofpoint',
    'ppe-hosted.com': 'Proofpoint',
    'barracudanetworks.com': 'Barracuda',
    'messagingengine.com': 'Fastmail',
    'emailsrvr.com': 'Rackspace',
    'hostinger.com': 'Hostinger',
    'mailgun.org': 'Mailgun',
    'titan.email': 'Titan',
    'simply.com': 'Simply',
  };
  return named[p] ?? 'Other';
}

/** Turns company rows into the page index. Pure, so it is tested without a database. */
export function buildIndex(rows: CompanyRow[], suppressed: (domain: string) => boolean): LeadListIndex {
  const buckets = new Map<string, Bucket>();
  const seen = new Map<string, Bucket>();

  for (const row of rows) {
    const domain = row.domain.toLowerCase();
    if (!domain || suppressed(domain)) continue;
    const trade = tradeForCategory(row.category) ?? (row.kind === 'local' ? tradeForNiche(row.niche) : undefined);
    const city = cityForAddress(row.location) ?? (row.kind === 'local' ? cityForSearchLocation(row.searchLocation) : undefined);
    // A domain counts once, in the first trade and city it was placed in.
    let bucket = seen.get(domain);
    if (!bucket) {
      if (!trade || !city) continue;
      const k = key(trade.slug, city.slug);
      bucket = buckets.get(k) ?? { trade, city, businesses: new Map() };
      buckets.set(k, bucket);
      seen.set(domain, bucket);
    }
    const provider = row.mxHost ? providerName(row.mxHost) : null;
    const b = bucket.businesses.get(domain);
    if (b) {
      b.hasEmail ||= row.hasEmail;
      b.verified ||= row.verified;
      b.provider ??= provider;
    } else {
      bucket.businesses.set(domain, { domain, name: row.name.trim(), hasEmail: row.hasEmail, verified: row.verified, provider });
    }
  }

  const summaries = new Map<string, LeadListSummary>();
  for (const [k, b] of buckets) {
    const all = [...b.businesses.values()];
    const s: LeadListSummary = {
      trade: b.trade.slug,
      tradeName: b.trade.name,
      tradeSingular: b.trade.singular,
      city: b.city.slug,
      cityName: b.city.name,
      country: b.city.country,
      countryName: COUNTRY_NAMES[b.city.country] ?? b.city.country,
      businesses: all.length,
      withEmail: all.filter((x) => x.hasEmail).length,
      verified: all.filter((x) => x.verified).length,
    };
    if (s.businesses >= MIN_BUSINESSES && s.withEmail >= MIN_WITH_EMAIL) summaries.set(k, s);
  }

  const lists = [...summaries.values()].sort(
    (a, b) => b.withEmail - a.withEmail || b.businesses - a.businesses || a.trade.localeCompare(b.trade) || a.city.localeCompare(b.city),
  );

  const pages = new Map<string, LeadListResponse>();
  for (const s of lists) {
    const bucket = buckets.get(key(s.trade, s.city))!;
    const all = [...bucket.businesses.values()];
    const sample = all
      .filter((x) => isBusinessName(x.name, bucket.trade))
      .sort((a, b) => a.name.localeCompare(b.name, 'en') || a.domain.localeCompare(b.domain))
      .slice(0, SAMPLE_SIZE)
      .map((x) => ({ name: x.name, domain: x.domain }));

    const byProvider = new Map<string, number>();
    for (const x of all) if (x.provider) byProvider.set(x.provider, (byProvider.get(x.provider) ?? 0) + 1);
    const providersChecked = [...byProvider.values()].reduce((n, v) => n + v, 0);
    const providers =
      providersChecked >= MIN_PROVIDERS_CHECKED
        ? [...byProvider]
            .filter(([name]) => name !== 'Other')
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .slice(0, MAX_PROVIDERS)
            .map(([name, businesses]) => ({ name, businesses }))
        : [];

    const sameTrade = lists
      .filter((o) => o.trade === s.trade && o.city !== s.city)
      .sort((a, b) => Number(b.country === s.country) - Number(a.country === s.country))
      .slice(0, MAX_RELATED);
    const sameCity = lists.filter((o) => o.city === s.city && o.trade !== s.trade).slice(0, MAX_RELATED);

    pages.set(key(s.trade, s.city), {
      ...s,
      sample,
      providers,
      providersChecked: providers.length > 0 ? providersChecked : 0,
      sameTrade,
      sameCity,
    });
  }

  return { lists, pages };
}

/** Every company nvoke found on OpenStreetMap, with what its emails add up to. */
export async function loadRows(sql: Sql): Promise<CompanyRow[]> {
  return sql<CompanyRow[]>`
    select c.domain, c.name, c.category, c.location, s.kind,
      s.params->>'niche' as niche, s.params->>'location' as "searchLocation",
      -- Printed on the site, not guessed from a pattern, and not refused by the mail server.
      coalesce(bool_or(e.found_via is distinct from 'pattern' and e.verification is distinct from 'invalid'), false) as "hasEmail",
      coalesce(bool_or(e.found_via is distinct from 'pattern' and e.verification = 'valid'), false) as verified,
      min(ec.mx_host) as "mxHost"
    from companies c
    join searches s on s.id = c.search_id
    left join emails e on e.company_id = c.id
    left join email_checks ec on ec.address = e.address and ec.mx_host is not null
    where c.source = 'osm' and c.domain is not null and c.domain <> ''
    group by c.id, s.id
    order by c.domain, c.id`;
}

export async function loadIndex(sql: Sql): Promise<LeadListIndex> {
  const [rows, hashes] = await Promise.all([
    loadRows(sql),
    sql<{ hash: string }[]>`select hash from suppressions where kind = 'domain'`,
  ]);
  const suppressedHashes = new Set(hashes.map((h) => h.hash));
  return buildIndex(rows, (domain) => suppressedHashes.has(domainHash(domain)));
}

/** The index, built at most once per TTL; concurrent callers share one build. */
export function leadListCache(getSql: () => Sql, ttlMs = TTL_MS, now: () => number = Date.now) {
  let cached: { at: number; index: LeadListIndex } | null = null;
  let building: Promise<LeadListIndex> | null = null;
  const get = async (): Promise<LeadListIndex> => {
    if (cached && now() - cached.at < ttlMs) return cached.index;
    building ??= loadIndex(getSql())
      .then((index) => {
        cached = { at: now(), index };
        return index;
      })
      .finally(() => {
        building = null;
      });
    return building;
  };
  return {
    async lists(): Promise<LeadListsResponse> {
      return { lists: (await get()).lists, minBusinesses: MIN_BUSINESSES };
    },
    async page(trade: string, city: string): Promise<LeadListResponse | null> {
      if (!tradeBySlug(trade) || !cityBySlug(city)) return null;
      return (await get()).pages.get(key(trade, city)) ?? null;
    },
  };
}
