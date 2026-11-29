import type { MetadataRoute } from 'next';
import { ALTERNATIVE_SLUGS } from '@/lib/alternatives';
import { fetchEmailFormatIndex } from '@/lib/email-format';
import { MIN_HUB_CITIES, getLeadLists } from '@/lib/lead-lists';
import { site } from '@/lib/site';
import { SLUGS } from '@/lib/vs';

// Data pages come from the API, best data first, and are capped so Google
// meets a few hundred good pages before thousands (docs/spec/seo.md, rule 4).
// Raise a cap once Search Console shows most of that family indexed.
const EMAIL_FORMAT_CAP = 300;
const LEAD_LIST_CAP = 200;

export const revalidate = 86_400;

const TOOLS = [
  'email-verifier',
  'email-finder',
  'website-email-extractor',
  'email-permutator',
  'catch-all-checker',
  'mx-lookup',
  'spf-dmarc-checker',
  'disposable-email-checker',
];

const ROUTES: { path: string; priority: number }[] = [
  { path: '/', priority: 1 },
  { path: '/pricing', priority: 0.8 },
  { path: '/download', priority: 0.8 },
  { path: '/tools', priority: 0.8 },
  ...TOOLS.map((t) => ({ path: `/tools/${t}`, priority: 0.7 })),
  { path: '/vs', priority: 0.7 },
  ...SLUGS.map((s) => ({ path: `/vs/${s}`, priority: 0.7 })),
  { path: '/alternatives', priority: 0.7 },
  ...ALTERNATIVE_SLUGS.map((s) => ({ path: `/alternatives/${s}`, priority: 0.6 })),
  { path: '/email-format', priority: 0.6 },
  { path: '/leads', priority: 0.6 },
  { path: '/agents', priority: 0.7 },
  { path: '/docs', priority: 0.6 },
  { path: '/docs/api', priority: 0.6 },
  { path: '/docs/mcp', priority: 0.6 },
  { path: '/docs/webhooks', priority: 0.6 },
  { path: '/docs/agents', priority: 0.6 },
  { path: '/bot', priority: 0.5 },
  { path: '/opt-out', priority: 0.5 },
  { path: '/privacy', priority: 0.3 },
  { path: '/terms', priority: 0.3 },
];

/** A data family's paths, or none when the API is down; the static pages still go out. */
async function dataRoutes(): Promise<{ path: string; priority: number }[]> {
  const [formats, lists] = await Promise.all([
    fetchEmailFormatIndex().catch(() => []),
    getLeadLists().catch(() => []),
  ]);
  const perTrade = new Map<string, number>();
  for (const l of lists) perTrade.set(l.trade, (perTrade.get(l.trade) ?? 0) + 1);
  const trades = [...perTrade].filter(([, n]) => n >= MIN_HUB_CITIES).map(([t]) => t);
  return [
    ...formats.slice(0, EMAIL_FORMAT_CAP).map((f) => ({ path: `/email-format/${f.domain}`, priority: 0.5 })),
    ...trades.map((t) => ({ path: `/leads/${t}`, priority: 0.5 })),
    ...lists.slice(0, LEAD_LIST_CAP).map((l) => ({ path: `/leads/${l.trade}/${l.city}`, priority: 0.5 })),
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = [...ROUTES, ...(await dataRoutes())];
  return routes.map(({ path, priority }) => ({
    url: new URL(path, site.url).toString(),
    changeFrequency: 'monthly',
    priority,
  }));
}
