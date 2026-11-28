import type { Metadata } from 'next';
import Link from 'next/link';
import { RevealHeading } from '@/components/site/home/reveal';
import { Container } from '@/components/site/section';
import { JsonLd } from '@/components/site/tools/json-ld';
import { Button } from '@/components/ui/button';
import { fetchEmailFormatIndex, formatSignUpHref, patternLocal, percent, type EmailFormatSummary } from '@/lib/email-format';
import { site } from '@/lib/site';

export const revalidate = 86400;

const description =
  'How companies write their email addresses: first.last@, flast@ or first@, counted from addresses published on their own websites. Patterns only, never a person’s address.';

export const metadata: Metadata = {
  title: 'Company email formats: how each company writes its addresses',
  description,
  alternates: { canonical: '/email-format' },
  openGraph: {
    title: 'Company email formats',
    description,
    url: '/email-format',
    type: 'website',
    siteName: site.name,
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'nvoke: Find companies. Get emails that work.' }],
  },
};

/** The domains under their first character, A to Z, digits last. */
function byLetter(domains: EmailFormatSummary[]): [string, EmailFormatSummary[]][] {
  const groups = new Map<string, EmailFormatSummary[]>();
  for (const d of [...domains].sort((a, b) => a.domain.localeCompare(b.domain))) {
    const first = d.domain[0]?.toUpperCase() ?? '#';
    const key = /[A-Z]/.test(first) ? first : '#';
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  return [...groups.entries()].sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)));
}

/** How many domains use each pattern, most first. */
function patternCounts(domains: EmailFormatSummary[]) {
  const counts = new Map<EmailFormatSummary['pattern'], number>();
  for (const d of domains) counts.set(d.pattern, (counts.get(d.pattern) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

export default async function EmailFormatIndexPage() {
  const domains = await fetchEmailFormatIndex();
  const groups = byLetter(domains);
  const top = domains.slice(0, 12);
  const url = new URL('/email-format', site.url).toString();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${url}#page`,
    url,
    name: 'Company email formats',
    description,
    isPartOf: { '@type': 'WebSite', name: site.name, url: site.url },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="pt-16 pb-16 sm:pt-28 sm:pb-24">
        <Container>
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <p className="cap text-muted-foreground">Email formats</p>
            <RevealHeading as="h1" className="mt-6 text-display font-light text-balance" lines={['How companies', 'write their emails.']} />
            <p className="mt-6 max-w-xl text-lede text-pretty text-muted-foreground">
              The pattern each company uses for its people, counted from addresses on its own website. A company is listed once
              at least three addresses agree.
            </p>
          </div>
        </Container>
      </section>

      {domains.length === 0 ? (
        <section className="pb-24">
          <Container className="text-center">
            <p className="text-[15px] text-muted-foreground">No formats to show right now. Check back tomorrow.</p>
          </Container>
        </section>
      ) : (
        <>
          <section aria-labelledby="totals-title" className="border-t py-16 sm:py-20">
            <Container className="grid gap-12 lg:grid-cols-[1fr_2fr] lg:gap-16">
              <RevealHeading id="totals-title" className="text-headline font-light" lines={['By pattern.']} />
              <ul className="border-b">
                {patternCounts(domains).map(([pattern, n]) => (
                  <li key={pattern} className="grid grid-cols-[1fr_auto] items-baseline gap-3 border-t py-4">
                    <span className="font-mono text-[15px] text-foreground">{patternLocal(pattern)}@</span>
                    <span className="cap text-muted-foreground tabular-nums">
                      {n} {n === 1 ? 'company' : 'companies'} / {percent(n / domains.length)}
                    </span>
                  </li>
                ))}
              </ul>
            </Container>
          </section>

          <section aria-labelledby="top-title" className="border-t py-16 sm:py-20">
            <Container className="grid gap-12 lg:grid-cols-[1fr_2fr] lg:gap-16">
              <RevealHeading id="top-title" className="text-headline font-light" lines={['Most evidence.']} />
              <FormatList domains={top} />
            </Container>
          </section>

          <section aria-labelledby="az-title" className="border-t py-16 sm:py-20">
            <Container>
              <RevealHeading id="az-title" className="text-headline font-light" lines={['A to Z.']} />
              <nav aria-label="Letters" className="cap mt-8 flex flex-wrap gap-3 text-muted-foreground">
                {groups.map(([letter]) => (
                  <a key={letter} href={`#letter-${letter}`} className="hover:text-foreground">
                    {letter}
                  </a>
                ))}
              </nav>
              <div className="mt-12 grid gap-12 md:grid-cols-2 lg:grid-cols-3">
                {groups.map(([letter, list]) => (
                  <div key={letter} id={`letter-${letter}`} className="scroll-mt-28">
                    <p className="cap text-primary">{letter}</p>
                    <ul className="mt-4 border-b">
                      {list.map((d) => (
                        <li key={d.domain} className="border-t">
                          <Link
                            href={`/email-format/${d.domain}`}
                            className="grid grid-cols-[1fr_auto] items-baseline gap-3 py-3 transition-colors hover:bg-foreground/[0.035]"
                          >
                            <span className="min-w-0 truncate text-[15px] text-foreground">{d.domain}</span>
                            <span className="cap text-muted-foreground">{patternLocal(d.pattern)}@</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Container>
          </section>
        </>
      )}

      <section aria-labelledby="close-title" className="border-t py-24 sm:py-36">
        <Container className="flex flex-col items-center text-center">
          <RevealHeading id="close-title" className="max-w-4xl text-display font-light" lines={['Not on the list?', 'Check one address.']} />
          <p className="mt-6 max-w-md text-lede text-pretty text-muted-foreground">
            Guess from the usual pattern, then ask the mail server if the mailbox exists.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Button asChild size="xl" variant="dark">
              <Link href="/tools/email-verifier">Verify an email, free</Link>
            </Button>
            <Button asChild size="xl" variant="secondary">
              <Link href={formatSignUpHref('format_footer')}>Start free</Link>
            </Button>
          </div>
          <p className="mt-16 text-[14px] text-muted-foreground">
            Is your company listed?{' '}
            <Link href="/opt-out" className="text-foreground underline underline-offset-4">
              Remove it
            </Link>
            .
          </p>
        </Container>
      </section>
    </>
  );
}

function FormatList({ domains }: { domains: EmailFormatSummary[] }) {
  return (
    <ul className="border-b">
      {domains.map((d) => (
        <li key={d.domain} className="border-t">
          <Link
            href={`/email-format/${d.domain}`}
            className="grid grid-cols-[1fr_auto] items-baseline gap-3 py-4 transition-colors hover:bg-foreground/[0.035]"
          >
            <span className="min-w-0">
              <span className="block truncate text-[16px] text-foreground">{d.domain}</span>
              <span className="mt-1 block truncate text-[14px] text-muted-foreground">{d.example}</span>
            </span>
            <span className="cap text-right text-muted-foreground tabular-nums">
              {d.support} / {percent(d.share)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
