import type { Metadata } from 'next';
import Link from 'next/link';
import { RevealHeading } from '@/components/site/home/reveal';
import { Attribution, Breadcrumb, ListRows, ListSection } from '@/components/site/lead-lists/parts';
import { Container } from '@/components/site/section';
import { JsonLd } from '@/components/site/tools/json-ld';
import { Button } from '@/components/ui/button';
import { MIN_HUB_CITIES, getLeadLists, groupByTrade, leadListHref } from '@/lib/lead-lists';
import { site } from '@/lib/site';
import { toolOpenGraph } from '@/lib/tools';

export const revalidate = 86400;

const description =
  'Business email lists by trade and city: how many businesses nvoke has found with a website, how many publish an email and how many are verified. Real counts, a sample of each.';

export const metadata: Metadata = {
  title: 'Lead lists by trade and city',
  description,
  alternates: { canonical: '/leads' },
  openGraph: toolOpenGraph('Lead lists by trade and city', description, '/leads'),
};

export default async function LeadListsPage() {
  const lists = await getLeadLists();
  const trades = groupByTrade(lists).sort((a, b) => a.tradeName.localeCompare(b.tradeName, 'en'));
  const url = new URL('/leads', site.url).toString();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    url,
    name: 'Lead lists by trade and city',
    description,
    isPartOf: { '@type': 'WebSite', name: site.name, url: site.url },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="pt-16 pb-10 sm:pt-28 sm:pb-14">
        <Container>
          <Breadcrumb crumbs={[{ name: 'Lead lists' }]} />
          <RevealHeading as="h1" className="mt-6 max-w-4xl text-display font-light text-balance" lines={['Lead lists.', 'By trade and city.']} />
          <p className="mt-6 max-w-2xl text-lede text-pretty text-muted-foreground">
            Businesses nvoke has found on OpenStreetMap, counted per trade and city: with a website, with a published email, and
            verified with the mail server. A list shows up here once it has enough businesses to be worth a page.
          </p>
          <Button asChild size="lg" variant="dark" className="mt-10">
            <Link href="/sign-up?utm_source=leads&utm_medium=index">Search any trade, any city</Link>
          </Button>
        </Container>
      </section>
      {trades.length === 0 ? (
        <Container className="pb-20">
          <p className="cap border-t pt-6 text-muted-foreground">No lists yet.</p>
        </Container>
      ) : (
        trades.map((t) => (
          <ListSection key={t.trade} id={t.trade} title={`${t.tradeName}.`}>
            <ListRows lists={t.lists} label={(l) => `${l.cityName}, ${l.country}`} />
            {t.lists.length >= MIN_HUB_CITIES ? (
            <p className="mt-6">
              <Link href={leadListHref(t.trade)} className="cap text-muted-foreground underline underline-offset-4 hover:text-foreground">
                All {t.tradeName.toLowerCase()} lists
              </Link>
            </p>
            ) : null}
          </ListSection>
        ))
      )}
      <Attribution />
    </>
  );
}
