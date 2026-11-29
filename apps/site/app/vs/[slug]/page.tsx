import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Faq } from '@/components/site/faq';
import { RevealHeading } from '@/components/site/home/reveal';
import { Container } from '@/components/site/section';
import { VsCalculator } from '@/components/site/vs-calculator';
import { VsFaqLd } from '@/components/site/vs-faq-ld';
import { VsPlans } from '@/components/site/vs-plans';
import { Button } from '@/components/ui/button';
import { ALTERNATIVES } from '@/lib/alternatives';
import { formatCount, formatPrice, pricing } from '@/lib/pricing';
import { COMPETITORS, SLUGS, isSlug } from '@/lib/vs';
import { VS_CONTENT } from '../content';

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isSlug(slug)) return {};
  const c = COMPETITORS[slug];
  const content = VS_CONTENT[slug];
  const what = c.noQuote ? 'plans side by side' : 'price calculator';
  return {
    title: `${content.headline}: ${what} and honest comparison`,
    description: `${content.intro} ${c.name} prices read on ${c.readOn}.`,
    alternates: { canonical: `/vs/${c.slug}` },
  };
}

/** A part of the page: a hairline, a printed label, a headline that rises in. */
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

export default async function VsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isSlug(slug)) notFound();
  const c = COMPETITORS[slug];
  const content = VS_CONTENT[slug];
  const free = formatCount(pricing.free.emailsPerMonth);
  const cheapest = `${formatPrice(pricing.cheapest.price)} a month for ${formatCount(pricing.cheapest.emailsPerMonth)}`;
  const related = ALTERNATIVES[slug].options.map((s) => COMPETITORS[s]);

  return (
    <Container>
      <VsFaqLd items={content.faq} />
      {/* The head and the calculator: the two displays counting the bill are the hero. */}
      <section aria-labelledby="vs-title" className="pt-20 pb-20 sm:pt-32 sm:pb-28">
        <nav aria-label="Breadcrumb">
          <ol className="cap flex items-center gap-2 text-muted-foreground">
            <li>
              <Link href="/vs" className="hover:text-foreground">
                Compare
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-primary">
              vs {c.name}
            </li>
          </ol>
        </nav>
        <RevealHeading as="h1" id="vs-title" className="mt-6 max-w-4xl text-display font-light" lines={[content.headline]} />
        <p className="mt-6 max-w-2xl text-lede text-pretty text-muted-foreground">{content.intro}</p>
        <p className="cap mt-6 text-muted-foreground">
          nvoke: {free} free a month, then from {cheapest}
        </p>
        <div className="mt-16 sm:mt-24">
          {c.noQuote ? (
            <p className="max-w-2xl text-title font-light text-pretty">{c.noQuote}</p>
          ) : (
            <VsCalculator slug={c.slug} />
          )}
        </div>
      </section>

      <Part id="where" label="Honest" title="Who wins where.">
        <div className="grid gap-16 md:grid-cols-2 md:gap-10">
          {[
            { title: `Pick ${c.name} when`, items: content.theyWin },
            { title: 'Pick nvoke when', items: content.weWin },
          ].map((side) => (
            <div key={side.title} className="flex flex-col">
              <h3 className="text-title font-light">{side.title}</h3>
              <ul className="mt-8 border-b">
                {side.items.map((t, i) => (
                  <li key={t} className="grid grid-cols-[2.25rem_1fr] gap-2 border-t py-4 text-[15px] text-pretty text-muted-foreground">
                    <span className="cap pt-0.5 tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Part>

      <Part id="plans" label="Their plans" title={`What ${c.name} charges.`}>
        <VsPlans c={c} />
      </Part>

      <section id="faq" aria-labelledby="faq-title" className="grid gap-12 border-t py-20 sm:py-28 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <RevealHeading id="faq-title" className="text-headline font-light" lines={['Questions.']} />
        <Faq items={content.faq} />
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
          More {c.name} alternatives, with prices side by side:{' '}
          <Link href={`/alternatives/${c.slug}`} className={linkClass}>
            {c.name} alternatives
          </Link>
          . Other comparisons:{' '}
          {related.map((o, i) => (
            <span key={o.slug}>
              {i > 0 ? ', ' : ''}
              <Link href={`/vs/${o.slug}`} className={linkClass}>
                nvoke vs {o.name}
              </Link>
            </span>
          ))}
          , or{' '}
          <Link href="/vs" className={linkClass}>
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
