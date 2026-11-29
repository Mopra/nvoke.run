// Data and copy for the lead list pages under /leads (docs/spec/lead-list-pages.md).
// The numbers come from the API's public /v1/lead-lists routes; the words
// here are short fixed templates, so what differs between pages is the data.

import { LeadListResponse, LeadListsResponse, type LeadListSummary } from '@nvoke/shared';
import { apiUrl } from '@/lib/api';
import { formatCount, pricing } from '@/lib/pricing';

/** A page is built again at most once a day. */
export const LEAD_LIST_REVALIDATE = 86_400;

/** A trade hub needs this many cities with a page, or it 404s. */
export const MIN_HUB_CITIES = 2;

const isBuild = () => process.env['NEXT_PHASE'] === 'phase-production-build';

/**
 * Every trade and city with a page, best data first. An unreachable API
 * gives an empty list while the site builds, so the build never fails; at
 * run time it throws, so Next keeps serving the last good page.
 */
export async function getLeadLists(): Promise<LeadListSummary[]> {
  try {
    const res = await fetch(`${apiUrl}/v1/lead-lists`, { next: { revalidate: LEAD_LIST_REVALIDATE } });
    if (!res.ok) throw new Error(`lead lists answered ${res.status}`);
    return LeadListsResponse.parse(await res.json()).lists;
  } catch (err) {
    if (isBuild()) return [];
    throw err;
  }
}

/** One page, or null when it does not qualify. Throws when the API is down, as above. */
export async function getLeadList(trade: string, city: string): Promise<LeadListResponse | null> {
  if (!/^[a-z0-9-]{1,64}$/.test(trade) || !/^[a-z0-9-]{1,64}$/.test(city)) return null;
  try {
    const res = await fetch(`${apiUrl}/v1/lead-lists/${trade}/${city}`, { next: { revalidate: LEAD_LIST_REVALIDATE } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`lead list answered ${res.status}`);
    return LeadListResponse.parse(await res.json());
  } catch (err) {
    if (isBuild()) return null;
    throw err;
  }
}

export const leadListHref = (trade: string, city?: string) => (city ? `/leads/${trade}/${city}` : `/leads/${trade}`);

/** A whole percent, never 0% for a count above 0. */
export function share(part: number, whole: number): string {
  if (whole === 0) return '0%';
  const p = Math.round((part / whole) * 100);
  return `${part > 0 && p === 0 ? '<1' : p}%`;
}

export const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** "Dentists in Chicago email list: 34 businesses, 17 with email". */
export function listTitle(l: LeadListSummary): string {
  return `${l.tradeName} in ${l.cityName} email list: ${l.businesses} businesses, ${l.withEmail} with email`;
}

export function listDescription(l: LeadListSummary): string {
  return `nvoke has found ${l.businesses} ${lower(l.tradeName)} in ${l.cityName}, ${l.countryName} with a website. ${l.withEmail} publish an email address (${share(l.withEmail, l.businesses)}), ${l.verified} verified with the mail server. See a sample and get the full list.`;
}

/**
 * Where the call to action goes: sign up, then /app, which opens the local
 * search form filled in from `trade` and `city` (docs/web-app.md).
 */
export function leadListSignUpHref(l: LeadListSummary): string {
  const q = new URLSearchParams({
    trade: lower(l.tradeName),
    city: l.cityName,
    utm_source: 'leads',
    utm_medium: 'list_page',
    utm_campaign: `${l.trade}-${l.city}`,
  });
  return signUpHref(q);
}

/**
 * Sign up with params for /app. They ride as plain params and again in a
 * `redirect_url` inside /app, which Clerk keeps across its email code step.
 */
export function signUpHref(q: URLSearchParams): string {
  const withRedirect = new URLSearchParams(q);
  withRedirect.set('redirect_url', `/app?${q.toString()}`);
  return `/sign-up?${withRedirect.toString()}`;
}

export type LeadListFaq = { q: string; a: string };

/** Questions answered from the page's own numbers. */
export function listFaq(l: LeadListResponse): LeadListFaq[] {
  const trades = lower(l.tradeName);
  const faq: LeadListFaq[] = [
    {
      q: `How many ${trades} in ${l.cityName} have an email address?`,
      a: `Of the ${l.businesses} ${trades} in ${l.cityName} nvoke has found with a website, ${l.withEmail} (${share(l.withEmail, l.businesses)}) publish an email address on their own site.`,
    },
    {
      q: `How many of those emails are verified?`,
      a: `${l.verified} of the ${l.businesses} have an address the mail server confirmed exists (${share(l.verified, l.businesses)}). nvoke checks each address with its mail server when you run a search, so a fresh list is usually higher.`,
    },
  ];
  if (l.providers.length > 0) {
    const top = l.providers[0]!;
    faq.push({
      q: `Which email provider do ${trades} in ${l.cityName} use most?`,
      a: `${top.name}: ${top.businesses} of the ${l.providersChecked} whose mail server nvoke asked (${share(top.businesses, l.providersChecked)}).`,
    });
  }
  faq.push(
    {
      q: 'Where does this data come from?',
      a: 'The businesses come from OpenStreetMap. The email counts come from each business’s own website, read by nvoke with robots.txt honoured. These are the businesses nvoke has found so far, not every one in the city.',
    },
    {
      q: `How do I get the full list with emails?`,
      a: `Sign up and run a search for ${trades} in ${l.cityName}. nvoke finds the businesses, reads their sites and checks every address. The free plan includes ${formatCount(pricing.free.emailsPerMonth)} verified emails a month and exports to CSV.`,
    },
    {
      q: 'My business is listed. How do I get removed?',
      a: 'Opt your domain out at nvoke.run/opt-out. It leaves every list at once and is never collected again.',
    },
  );
  return faq;
}

/** Trades with at least one page, each with its cities, best first. */
export function groupByTrade(lists: LeadListSummary[]): { trade: string; tradeName: string; lists: LeadListSummary[] }[] {
  const byTrade = new Map<string, { trade: string; tradeName: string; lists: LeadListSummary[] }>();
  for (const l of lists) {
    const g = byTrade.get(l.trade) ?? { trade: l.trade, tradeName: l.tradeName, lists: [] };
    g.lists.push(l);
    byTrade.set(l.trade, g);
  }
  return [...byTrade.values()];
}
