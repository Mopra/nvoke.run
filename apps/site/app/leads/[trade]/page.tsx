import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RevealHeading } from '@/components/site/home/reveal';
import { Attribution, Breadcrumb, ListRows, ListSection } from '@/components/site/lead-lists/parts';
import { Container } from '@/components/site/section';
import { JsonLd } from '@/components/site/tools/json-ld';
import { Button } from '@/components/ui/button';
import { MIN_HUB_CITIES, getLeadLists, leadListHref, lower, signUpHref } from '@/lib/lead-lists';
import { site } from '@/lib/site';
import { toolOpenGraph } from '@/lib/tools';

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateStaticParams(): Promise<{ trade: string }[]> {
  return [];
}

type Params = { params: Promise<{ trade: string }> };

/** A hub with fewer than MIN_HUB_CITIES cities is a thin page: none at all (docs/spec/seo.md, rule 2). */
async function tradeLists(trade: string) {
  const lists = (await getLeadLists()).filter((l) => l.trade === trade);
  return lists.length >= MIN_HUB_CITIES ? lists : [];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { trade } = await params;
  const lists = await tradeLists(trade);
  const first = lists[0];
  if (!first) return { title: 'Lead lists not found', robots: { index: false } };
  const businesses = lists.reduce((n, l) => n + l.businesses, 0);
  const description = `${first.tradeName} email lists for ${lists.length} ${lists.length === 1 ? 'city' : 'cities'}: ${businesses} businesses with a website, counted with how many publish an email and how many are verified.`;
  return {
    title: `${first.tradeName} email lists by city`,
    description,
    alternates: { canonical: leadListHref(trade) },
    openGraph: toolOpenGraph(`${first.tradeName} email lists by city`, description, leadListHref(trade)),
  };
}

export default async function TradeHubPage({ params }: Params) {
  const { trade } = await params;
  const lists = await tradeLists(trade);
  const first = lists[0];
  if (!first) notFound();

  const url = new URL(leadListHref(trade), site.url).toString();
  const byCountry = new Map<string, typeof lists>();
  for (const l of lists) byCountry.set(l.countryName, [...(byCountry.get(l.countryName) ?? []), l]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    url,
    name: `${first.tradeName} email lists by city`,
    isPartOf: { '@type': 'WebSite', name: site.name, url: site.url },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: lists.map((l, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: `${l.tradeName} in ${l.cityName}`,
        url: new URL(leadListHref(l.trade, l.city), site.url).toString(),
      })),
    },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="pt-16 pb-10 sm:pt-28 sm:pb-14">
        <Container>
          <Breadcrumb crumbs={[{ name: 'Lead lists', href: '/leads' }, { name: first.tradeName }]} />
          <RevealHeading as="h1" className="mt-6 max-w-4xl text-display font-light text-balance" lines={[`${first.tradeName}`, 'email lists.']} />
          <p className="mt-6 max-w-2xl text-lede text-pretty text-muted-foreground">
            Every city where nvoke has found enough {lower(first.tradeName)} with a website, with how many publish an email address.
          </p>
          <Button asChild size="lg" variant="dark" className="mt-10">
            <Link href={signUpHref(new URLSearchParams({ trade: lower(first.tradeName), utm_source: 'leads', utm_medium: 'trade_hub', utm_campaign: trade }))}>
              Search any city
            </Link>
          </Button>
        </Container>
      </section>
      {[...byCountry].map(([country, rows]) => (
        <ListSection key={country} id={`country-${rows[0]!.country.toLowerCase()}`} title={`${country}.`}>
          <ListRows lists={rows} label={(l) => l.cityName} />
        </ListSection>
      ))}
      <Attribution />
    </>
  );
}
