import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Faq } from '@/components/site/faq';
import { RevealHeading } from '@/components/site/home/reveal';
import { Attribution, Breadcrumb, ListDisplay, ListRows, ListSection } from '@/components/site/lead-lists/parts';
import { Container } from '@/components/site/section';
import { JsonLd } from '@/components/site/tools/json-ld';
import { Button } from '@/components/ui/button';
import { formatCount, pricing } from '@/lib/pricing';
import {
  getLeadList,
  leadListHref,
  leadListSignUpHref,
  listDescription,
  listFaq,
  listTitle,
  lower,
  share,
} from '@/lib/lead-lists';
import { site } from '@/lib/site';
import { toolOpenGraph } from '@/lib/tools';

export const revalidate = 86400;
export const dynamicParams = true;

/** Nothing is built ahead: each page renders on its first visit and is kept a day. */
export async function generateStaticParams(): Promise<{ trade: string; city: string }[]> {
  return [];
}

type Params = { params: Promise<{ trade: string; city: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { trade, city } = await params;
  const list = await getLeadList(trade, city);
  if (!list) return { title: 'Lead list not found', robots: { index: false } };
  const path = leadListHref(list.trade, list.city);
  const description = listDescription(list);
  return {
    title: listTitle(list),
    description,
    alternates: { canonical: path },
    openGraph: toolOpenGraph(`${list.tradeName} in ${list.cityName} email list`, description, path),
  };
}

export default async function LeadListPage({ params }: Params) {
  const { trade, city } = await params;
  const list = await getLeadList(trade, city);
  if (!list) notFound();

  const trades = lower(list.tradeName);
  const path = leadListHref(list.trade, list.city);
  const url = new URL(path, site.url).toString();
  const faq = listFaq(list);
  const freeEmails = formatCount(pricing.free.emailsPerMonth);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#page`,
        url,
        name: `${list.tradeName} in ${list.cityName} email list`,
        description: listDescription(list),
        isPartOf: { '@type': 'WebSite', name: site.name, url: site.url },
        breadcrumb: {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Lead lists', item: new URL('/leads', site.url).toString() },
            // The trade hub exists only with other cities (MIN_HUB_CITIES); else no link to a 404.
            ...(list.sameTrade.length > 0
              ? [{ '@type': 'ListItem', position: 2, name: list.tradeName, item: new URL(leadListHref(list.trade), site.url).toString() }]
              : []),
            { '@type': 'ListItem', position: list.sameTrade.length > 0 ? 3 : 2, name: list.cityName, item: url },
          ],
        },
      },
      ...(list.sample.length > 0
        ? [
            {
              '@type': 'ItemList',
              name: `${list.tradeName} in ${list.cityName}`,
              numberOfItems: list.sample.length,
              itemListElement: list.sample.map((b, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                item: { '@type': 'LocalBusiness', name: b.name, url: `https://${b.domain}`, address: { '@type': 'PostalAddress', addressLocality: list.cityName, addressCountry: list.country } },
              })),
            },
          ]
        : []),
      {
        '@type': 'FAQPage',
        mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="pt-16 pb-14 sm:pt-28 sm:pb-20">
        <Container>
          <Breadcrumb
            crumbs={[
              { name: 'Lead lists', href: '/leads' },
              list.sameTrade.length > 0 ? { name: list.tradeName, href: leadListHref(list.trade) } : { name: list.tradeName },
              { name: list.cityName },
            ]}
          />
          <RevealHeading
            as="h1"
            className="mt-6 max-w-4xl text-display font-light text-balance"
            lines={[`${list.tradeName} in ${list.cityName}`, 'email list.']}
          />
          <p className="mt-6 max-w-2xl text-lede text-pretty text-muted-foreground">
            nvoke has found {list.businesses} {trades} in {list.cityName}, {list.countryName} with a website. {list.withEmail}{' '}
            publish an email address on their own site ({share(list.withEmail, list.businesses)}), and {list.verified} have an
            address the mail server confirmed.
          </p>
          <div className="mt-12 sm:mt-16">
            <ListDisplay list={list} />
          </div>
          <div className="mt-10 flex flex-col items-start gap-4">
            <Button asChild size="xl" variant="dark">
              <Link href={leadListSignUpHref(list)}>Get the full list with verified emails</Link>
            </Button>
            <p className="cap text-muted-foreground">{freeEmails} verified emails a month, free · CSV export</p>
          </div>
        </Container>
      </section>

      {list.sample.length > 0 ? (
        <ListSection
          id="sample"
          title="A few of them."
          intro={`${list.sample.length} of the ${list.businesses}, by name. Business name and website only; the addresses are in the full list.`}
        >
          <table className="w-full border-b text-left">
            <thead className="sr-only">
              <tr>
                <th scope="col">Business</th>
                <th scope="col">Website</th>
              </tr>
            </thead>
            <tbody>
              {list.sample.map((b, i) => (
                <tr key={b.domain} className="border-t">
                  <td className="cap w-10 py-4 align-baseline text-muted-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</td>
                  <td className="py-4 pr-4 align-baseline text-[17px] text-pretty">{b.name}</td>
                  <td className="cap py-4 text-right align-baseline break-all text-muted-foreground">{b.domain}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ListSection>
      ) : null}

      {list.providers.length > 0 ? (
        <ListSection
          id="providers"
          title="Where their mail lives."
          intro={`Mail providers of the ${list.providersChecked} ${trades} whose mail server nvoke asked.`}
        >
          <ul className="border-b">
            {list.providers.map((p) => (
              <li key={p.name} className="grid grid-cols-[1fr_auto] items-baseline gap-4 border-t py-4">
                <span className="text-[17px]">{p.name}</span>
                <span className="cap text-muted-foreground tabular-nums">
                  {p.businesses} · {share(p.businesses, list.providersChecked)}
                </span>
              </li>
            ))}
          </ul>
        </ListSection>
      ) : null}

      {list.sameTrade.length > 0 ? (
        <ListSection id="other-cities" title={`${list.tradeName} elsewhere.`}>
          <ListRows lists={list.sameTrade} label={(l) => `${l.tradeName} in ${l.cityName}, ${l.country}`} />
          <p className="mt-6">
            <Link href={leadListHref(list.trade)} className="cap text-muted-foreground underline underline-offset-4 hover:text-foreground">
              Every city for {trades}
            </Link>
          </p>
        </ListSection>
      ) : null}

      {list.sameCity.length > 0 ? (
        <ListSection id="other-trades" title={`More in ${list.cityName}.`}>
          <ListRows lists={list.sameCity} label={(l) => `${l.tradeName} in ${l.cityName}`} />
        </ListSection>
      ) : null}

      <ListSection id="faq" title="Questions.">
        <Faq items={faq} />
      </ListSection>

      <Attribution />
    </>
  );
}
