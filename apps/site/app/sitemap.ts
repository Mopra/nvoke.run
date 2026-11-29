import type { MetadataRoute } from 'next';
import { ALTERNATIVE_SLUGS } from '@/lib/alternatives';
import { fetchEmailFormatIndex } from '@/lib/email-format';
import { getLeadLists, groupByTrade, leadListHref } from '@/lib/lead-lists';
import { site } from '@/lib/site';
import { tools } from '@/lib/tools';
import { SLUGS } from '@/lib/vs';

// The data families come from the API, so the sitemap is rebuilt once a day
// like their pages.
export const revalidate = 86400;

/**
 * Data pages listed per family, best data first (docs/spec/seo.md rule 4).
 * Raise them as Search Console shows the listed pages indexed.
 */
const EMAIL_FORMAT_CAP = 300;
const LEAD_LIST_CAP = 300;

const ROUTES: { path: string; priority: number }[] = [
  { path: '/', priority: 1 },
  { path: '/pricing', priority: 0.8 },
  { path: '/download', priority: 0.8 },
  { path: '/tools', priority: 0.8 },
  ...tools.map((t) => ({ path: t.href, priority: 0.7 })),
  { path: '/vs', priority: 0.7 },
  ...SLUGS.map((slug) => ({ path: `/vs/${slug}`, priority: 0.7 })),
  { path: '/alternatives', priority: 0.6 },
  ...ALTERNATIVE_SLUGS.map((slug) => ({ path: `/alternatives/${slug}`, priority: 0.6 })),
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

/** Every email format and lead list page worth listing, capped. Empty while the API is down at build. */
async function dataRoutes(): Promise<{ path: string; priority: number }[]> {
  const [formats, lists] = await Promise.all([fetchEmailFormatIndex(), getLeadLists()]);
  const listed = lists.slice(0, LEAD_LIST_CAP);
  return [
    ...formats.slice(0, EMAIL_FORMAT_CAP).map((d) => ({ path: `/email-format/${d.domain}`, priority: 0.5 })),
    ...groupByTrade(listed).map((g) => ({ path: leadListHref(g.trade), priority: 0.5 })),
    ...listed.map((l) => ({ path: leadListHref(l.trade, l.city), priority: 0.5 })),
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
