import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlternativesPriceTable } from '@/components/site/alternatives-price-table';
import { Faq } from '@/components/site/faq';
import { RevealHeading } from '@/components/site/home/reveal';
import { Container } from '@/components/site/section';
import { VsFaqLd } from '@/components/site/vs-faq-ld';
import { Button } from '@/components/ui/button';
import { ALTERNATIVES, ONE_LINE, cheapestAt, fromPrice, priceRows } from '@/lib/alternatives';
import { formatCount, formatPrice, pricing } from '@/lib/pricing';
import { COMPETITORS, SLUGS, isSlug, type Slug } from '@/lib/vs';

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isSlug(slug)) return {};
  const c = COMPETITORS[slug];
  const names = ALTERNATIVES[slug].options.map((s) => COMPETITORS[s].name);
  return {
    title: `${c.name} alternatives compared on price per email`,
    description: `Why people switch from ${c.name}, when to stay, and what 1,000 and 10,000 verified emails a month cost on nvoke, ${names.join(', ')}. Prices read ${c.readOn}.`,
    alternates: { canonical: `/alternatives/${c.slug}` },
  };
}

function Part({ id, label, title, children }: { id: string; label: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 border-t py-20 sm:py-28">
      <p className="cap text-muted-foreground">{label}</p>
      <RevealHeading id={`${id}-title`} className="mt-6 max-w-3xl text-headline font-light" lines={[title]} />
      <div className="mt-12 sm:mt-16">{children}</div>
    </section>
  );
}

const linkClass = 'text-foreground underline underline-offset-4';

/** The questions: one written for this tool, two worked out from the prices. */
function faqFor(slug: Slug): { q: string; a: string }[] {
  const c = COMPETITORS[slug];
  const alt = ALTERNATIVES[slug];
  const small = cheapestAt(slug, 1_000);
  const big = cheapestAt(slug, 10_000);
  const freeOnes = alt.options.map((s) => COMPETITORS[s]).filter((o) => o.plans.some((p) => p.monthly === 0));
  const cheapestAnswer =
    small && big
      ? `Of the tools on this page, by published monthly prices: ${small.name} at 1,000 verified emails a month (${formatPrice(small.prices[0]!)}), and ${big.name} at 10,000 (${formatPrice(big.prices[1]!)}). Prices change, so the table shows the date each was read.`
      : 'The table on this page lists the published monthly prices side by side.';
  return [
    alt.faq,
    { q: `What is the cheapest ${c.name} alternative?`, a: cheapestAnswer },
    {
      q: `Is there a free ${c.name} alternative?`,
      a: `nvoke gives ${formatCount(pricing.free.emailsPerMonth)} verified emails a month free, every feature included, no card.${
        freeOnes.length ? ` ${freeOnes.map((o) => `${o.name} has ${o.freeTier}`).join('. ')}.` : ''
      }`,
    },
  ];
}

export default async function AlternativesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isSlug(slug)) notFound();
  const c = COMPETITORS[slug];
  const alt = ALTERNATIVES[slug];
  const free = formatCount(pricing.free.emailsPerMonth);
  const cheapest = `${formatPrice(pricing.cheapest.price)} a month for ${formatCount(pricing.cheapest.emailsPerMonth)}`;
  const faq = faqFor(slug);
  const options = alt.options.map((s) => COMPETITORS[s]);
  const others = SLUGS.filter((s) => s !== slug && !alt.options.includes(s)).slice(0, 6);

  return (
    <Container>
      <VsFaqLd items={faq} />
      <section aria-labelledby="alt-title" className="pt-20 pb-20 sm:pt-32 sm:pb-28">
        <nav aria-label="Breadcrumb">
          <ol className="cap flex items-center gap-2 text-muted-foreground">
            <li>
              <Link href="/alternatives" className="hover:text-foreground">
                Alternatives
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-primary">
              {c.name}
            </li>
          </ol>
        </nav>
        <RevealHeading as="h1" id="alt-title" className="mt-6 max-w-4xl text-display font-light" lines={[`${c.name} alternatives.`]} />
        <p className="mt-6 max-w-2xl text-lede text-pretty text-muted-foreground">{alt.why}</p>
        <p className="mt-6 max-w-2xl text-[15px] text-pretty">
          <span className="cap mr-2 text-muted-foreground">Stay if</span>
          {alt.stayIf}
        </p>

        <ol className="mt-16 border-b sm:mt-24">
          <li className="grid gap-2 border-t py-6 sm:grid-cols-[2.25rem_1fr_auto] sm:items-baseline sm:gap-8">
            <span className="cap text-primary tabular-nums">01</span>
            <span className="flex flex-col gap-1.5">
              <span className="text-title font-light">nvoke</span>
              <span className="max-w-2xl text-[15px] text-pretty text-muted-foreground">
                Finds companies by trade and place, reads their own websites and checks every email with the mail server. You pay only for
                valid results. Every feature on every plan, including the API and MCP.
              </span>
              <span className="cap text-muted-foreground">
                {free} free a month, then from {cheapest}
              </span>
            </span>
            <Link href={`/vs/${c.slug}`} className="cap inline-flex items-center gap-2 whitespace-nowrap text-muted-foreground hover:text-foreground">
              <span aria-hidden="true" className="led led-on" />
              nvoke vs {c.name}
            </Link>
          </li>
          {options.map((o, i) => (
            <li key={o.slug} className="grid gap-2 border-t py-6 sm:grid-cols-[2.25rem_1fr_auto] sm:items-baseline sm:gap-8">
              <span className="cap text-muted-foreground tabular-nums">{String(i + 2).padStart(2, '0')}</span>
              <span className="flex flex-col gap-1.5">
                <span className="text-title font-light">{o.name}</span>
                <span className="max-w-2xl text-[15px] text-pretty text-muted-foreground">{ONE_LINE[o.slug]}</span>
                <span className="cap text-muted-foreground">
                  Free: {o.freeTier}. {fromPrice(o)}
                </span>
              </span>
              <Link href={`/vs/${o.slug}`} className="cap inline-flex items-center gap-2 whitespace-nowrap text-muted-foreground hover:text-foreground">
                <span aria-hidden="true" className="led" />
                nvoke vs {o.name}
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <Part id="price" label="Per verified email" title="What the same month costs.">
        <AlternativesPriceTable rows={priceRows(slug)} />
        <p className="mt-6 max-w-3xl text-xs leading-relaxed text-pretty text-muted-foreground">
          The cheapest published plan that covers the volume, billed monthly, in US dollars excluding taxes. Euro prices use an approximate
          exchange rate. Verifiers count one credit per address checked, so they assume you already have the list. Each tool’s credit rules
          and the date we read its prices are on its comparison page.{' '}
          <Link href={`/vs/${c.slug}`} className={linkClass}>
            Calculate your own volume against {c.name}
          </Link>
          .
        </p>
      </Part>

      <section id="faq" aria-labelledby="faq-title" className="grid gap-12 border-t py-20 sm:py-28 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <RevealHeading id="faq-title" className="text-headline font-light" lines={['Questions.']} />
        <Faq items={faq} />
      </section>

      <section aria-labelledby="close-title" className="flex flex-col items-center border-t py-24 text-center sm:py-36">
        <RevealHeading id="close-title" className="max-w-3xl text-display font-light" lines={['Try it on', 'your own list.']} />
        <div className="mt-12 flex flex-wrap justify-center gap-3">
          <Button asChild size="xl" variant="dark">
            <Link href="/sign-up">Start free</Link>
          </Button>
          <Button asChild size="xl" variant="secondary">
            <Link href="/pricing">See pricing</Link>
          </Button>
        </div>
        <p className="cap mt-6 text-muted-foreground">{free} verified emails a month, free</p>
        <p className="mt-12 max-w-2xl text-[15px] text-pretty text-muted-foreground">
          Other alternatives:{' '}
          {others.map((s, i) => (
            <span key={s}>
              {i > 0 ? ', ' : ''}
              <Link href={`/alternatives/${s}`} className={linkClass}>
                {COMPETITORS[s].name}
              </Link>
            </span>
          ))}
          , or{' '}
          <Link href="/alternatives" className={linkClass}>
            all of them
          </Link>
          . Check an address now with the{' '}
          <Link href="/tools" className={linkClass}>
            free email tools
          </Link>
          .
        </p>
      </section>
    </Container>
  );
}
