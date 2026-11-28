import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FormatScreen } from '@/components/site/email-format/format-screen';
import { Faq } from '@/components/site/faq';
import { RevealHeading } from '@/components/site/home/reveal';
import { Container } from '@/components/site/section';
import { JsonLd } from '@/components/site/tools/json-ld';
import { SplitSection } from '@/components/site/tools/tool-page';
import { Button } from '@/components/ui/button';
import {
  fetchEmailFormat,
  fetchEmailFormatIndex,
  formatSignUpHref,
  monthName,
  PATTERN_WORDS,
  patternLocal,
  patternTemplate,
  percent,
  PRERENDER,
  type EmailFormatResponse,
} from '@/lib/email-format';
import { formatCount, pricing } from '@/lib/pricing';
import { site } from '@/lib/site';

export const revalidate = 86400;
export const dynamicParams = true;

type Params = { params: Promise<{ domain: string }> };

export async function generateStaticParams() {
  const domains = await fetchEmailFormatIndex();
  return domains.slice(0, PRERENDER).map((d) => ({ domain: d.domain }));
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 'es'}`;

function describe(d: EmailFormatResponse): string {
  const parts = [
    `${d.domain} addresses follow ${patternTemplate(d.pattern.pattern, d.domain)}, like ${d.pattern.example}.`,
    `${d.pattern.count} of ${plural(d.total, 'address')} nvoke found match (${percent(d.share)}).`,
  ];
  if (d.provider) parts.push(`Mail runs on ${d.provider.name}.`);
  return parts.join(' ');
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { domain } = await params;
  const d = await fetchEmailFormat(decodeURIComponent(domain));
  if (!d) return { title: 'Email format not found', robots: { index: false } };
  const title = `${d.domain} email format: ${d.pattern.example} (${percent(d.share)})`;
  const description = describe(d);
  const url = `/email-format/${d.domain}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: 'website',
      siteName: site.name,
      images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'nvoke: Find companies. Get emails that work.' }],
    },
  };
}

function faqFor(d: EmailFormatResponse): { q: string; a: string }[] {
  const template = patternTemplate(d.pattern.pattern, d.domain);
  const faq = [
    {
      q: `What is the email format of ${d.domain}?`,
      a: `${template}: ${PATTERN_WORDS[d.pattern.pattern]}, like ${d.pattern.example}. ${d.pattern.count} of the ${plural(d.total, 'address')} of named people nvoke found on ${d.domain} follow it, ${percent(d.share)}.`,
    },
    {
      q: `Does ${d.domain} use other formats?`,
      a:
        d.others.length > 0
          ? `Some addresses differ: ${d.others.map((o) => `${o.example} (${o.count})`).join(', ')}. Try ${d.pattern.example} first.`
          : `Not in our data. Every address of a named person we found follows ${template}.`,
    },
  ];
  if (d.provider) {
    faq.push({
      q: `Who hosts email for ${d.domain}?`,
      a:
        d.provider.name === 'Own mail server'
          ? `${d.domain} runs its own mail server, going by its MX records.`
          : `${d.provider.name}, going by its MX records (${d.provider.mxDomain}).`,
    });
  }
  if (d.catchAll !== null) {
    faq.push({
      q: `Is ${d.domain} a catch-all domain?`,
      a: d.catchAll
        ? 'Yes. Its mail server accepts any address, so no check can prove a guessed address exists. The pattern is your best bet.'
        : 'No. Its mail server rejects addresses that do not exist, so a verifier can tell a right guess from a wrong one before you send.',
    });
  }
  if (d.roles.length > 0) {
    faq.push({
      q: `What general inboxes does ${d.domain} publish?`,
      a: `Its website lists ${d.roles.join(', ')}.`,
    });
  }
  faq.push({
    q: `How do I find one person’s email at ${d.domain}?`,
    a: `Put their name into ${template} and check the result with a verifier before you send. nvoke does it for whole lists: it reads the people a company names on its site, builds their addresses and asks the mail server.`,
  });
  return faq;
}

export default async function EmailFormatPage({ params }: Params) {
  const { domain } = await params;
  const d = await fetchEmailFormat(decodeURIComponent(domain));
  if (!d) notFound();

  const url = new URL(`/email-format/${d.domain}`, site.url).toString();
  const indexUrl = new URL('/email-format', site.url).toString();
  const faq = faqFor(d);
  const patterns = [d.pattern, ...d.others];
  const free = formatCount(pricing.free.emailsPerMonth);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#page`,
        url,
        name: `${d.domain} email format`,
        description: describe(d),
        dateModified: `${d.lastSeen}-01`,
        isPartOf: { '@type': 'WebSite', name: site.name, url: site.url },
        about: { '@type': 'Organization', url: `https://${d.domain}` },
        breadcrumb: {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Email formats', item: indexUrl },
            { '@type': 'ListItem', position: 2, name: d.domain, item: url },
          ],
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    ],
  };

  const facts: { term: string; value: string }[] = [
    { term: 'Format', value: `${patternTemplate(d.pattern.pattern, d.domain)} (${PATTERN_WORDS[d.pattern.pattern]})` },
    { term: 'Evidence', value: `${d.pattern.count} of ${plural(d.total, 'address')}, ${percent(d.share)}` },
    {
      term: 'Mail provider',
      value: d.provider ? (d.provider.name === 'Own mail server' ? 'Own mail server' : `${d.provider.name} (MX ${d.provider.mxDomain})`) : 'Unknown',
    },
    { term: 'Catch-all', value: d.catchAll === null ? 'Not known' : d.catchAll ? 'Yes, accepts any address' : 'No, rejects unknown addresses' },
    { term: 'General inboxes', value: d.roles.length > 0 ? d.roles.join(', ') : 'None found' },
    { term: 'Last seen', value: monthName(d.lastSeen) },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="pt-16 pb-20 sm:pt-28 sm:pb-28">
        <Container>
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <nav aria-label="Breadcrumb">
              <ol className="cap flex flex-wrap items-center justify-center gap-2 text-muted-foreground">
                <li>
                  <Link href="/email-format" className="underline-offset-4 hover:text-foreground hover:underline">
                    Email formats
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="break-all text-primary">
                  {d.domain}
                </li>
              </ol>
            </nav>
            <RevealHeading as="h1" className="mt-6 text-display font-light text-balance break-words" lines={[`${d.domain} email format`]} />
            <p className="mt-6 max-w-xl text-lede text-pretty text-muted-foreground">
              People at {d.domain} get addresses like {d.pattern.example}. {d.pattern.count} of the {plural(d.total, 'address')} we
              found follow it.
            </p>
          </div>
          <div className="mx-auto mt-14 max-w-3xl sm:mt-20">
            <FormatScreen data={d} />
          </div>
          <div className="mt-12 flex flex-wrap justify-center gap-3">
            <Button asChild size="xl" variant="dark">
              <Link href={formatSignUpHref('format_result', d.domain)}>Find people at {d.domain}</Link>
            </Button>
            <Button asChild size="xl" variant="secondary">
              <Link href="/tools/email-verifier">Verify a guess, free</Link>
            </Button>
          </div>
        </Container>
      </section>

      <SplitSection id="patterns" title="Patterns seen.">
        <ul className="border-b">
          {patterns.map((p, i) => (
            <li key={p.pattern} className="grid grid-cols-[2.25rem_1fr_auto] items-baseline gap-3 border-t py-5 sm:grid-cols-[3rem_1fr_auto]">
              <span className="cap text-muted-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0">
                <span className="block font-mono text-[15px] break-all text-foreground">{patternTemplate(p.pattern, d.domain)}</span>
                <span className="mt-1 block text-[14px] break-all text-muted-foreground">{p.example}</span>
              </span>
              <span className="cap text-right text-muted-foreground tabular-nums">
                {p.count} / {percent(p.count / d.total)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-2xl text-[15px] text-pretty text-muted-foreground">
          Counted from addresses published on {d.domain}’s own pages and matched to the people those pages name. Shown with a
          stand-in, Jane Doe. No one’s real address is listed here.
        </p>
      </SplitSection>

      <SplitSection id="facts" title="The domain.">
        <dl className="border-b">
          {facts.map((f) => (
            <div key={f.term} className="grid gap-2 border-t py-5 sm:grid-cols-[13rem_1fr] sm:gap-8">
              <dt className="cap pt-0.5 text-muted-foreground">{f.term}</dt>
              <dd className="text-[15px] break-words text-pretty text-foreground">{f.value}</dd>
            </div>
          ))}
        </dl>
      </SplitSection>

      <SplitSection id="faq" title="Questions.">
        <Faq items={faq} />
      </SplitSection>

      {d.related.length > 0 ? (
        <SplitSection id="related" title="Similar companies.">
          <ul className="border-b">
            {d.related.map((r) => (
              <li key={r.domain} className="border-t">
                <Link
                  href={`/email-format/${r.domain}`}
                  className="grid grid-cols-[1fr_auto] items-baseline gap-3 py-4 transition-colors hover:bg-foreground/[0.035]"
                >
                  <span className="min-w-0 truncate text-[16px] text-foreground">{r.domain}</span>
                  <span className="cap truncate text-muted-foreground">
                    {patternLocal(r.pattern)}@
                    {r.provider ? ` / ${r.provider}` : ''}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[15px] text-muted-foreground">
            <Link href="/email-format" className="text-foreground underline underline-offset-4">
              All email formats
            </Link>
          </p>
        </SplitSection>
      ) : null}

      <section aria-labelledby="close-title" className="py-24 sm:py-36">
        <Container className="flex flex-col items-center text-center">
          <RevealHeading id="close-title" className="max-w-4xl text-display font-light" lines={['A pattern is a guess.', 'A check is a fact.']} />
          <p className="mt-6 max-w-md text-lede text-pretty text-muted-foreground">
            nvoke finds the people a company names, builds their addresses and asks the mail server before you send.
          </p>
          <Button asChild size="xl" variant="dark" className="mt-10">
            <Link href={formatSignUpHref('format_footer', d.domain)}>Start free</Link>
          </Button>
          <p className="cap mt-6 text-muted-foreground">{free} verified emails a month, free</p>
          <p className="mt-16 text-[14px] text-muted-foreground">
            Is this your company?{' '}
            <Link href="/opt-out" className="text-foreground underline underline-offset-4">
              Remove this page
            </Link>
            . Opt out the whole domain and we delete what we hold.
          </p>
        </Container>
      </section>
    </>
  );
}
