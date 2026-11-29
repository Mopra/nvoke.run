import type { Metadata } from 'next';
import Link from 'next/link';
import { RevealHeading } from '@/components/site/home/reveal';
import { Container } from '@/components/site/section';
import { Button } from '@/components/ui/button';
import { ONE_LINE, fromPrice } from '@/lib/alternatives';
import { formatCount, formatPrice, pricing } from '@/lib/pricing';
import { COMPETITORS } from '@/lib/vs';

const NAMES = Object.values(COMPETITORS).map((c) => c.name);

export const metadata: Metadata = {
  title: `Alternatives to ${NAMES.slice(0, 3).join(', ')} and ${NAMES.length - 3} more email finders`,
  description: `Why people switch from ${NAMES.join(', ')}, when they should stay, and what verified emails cost on each, from dated pricing pages.`,
  alternates: { canonical: '/alternatives' },
};

export default function AlternativesIndexPage() {
  const free = formatCount(pricing.free.emailsPerMonth);
  const cheapest = `${formatPrice(pricing.cheapest.price)} a month for ${formatCount(pricing.cheapest.emailsPerMonth)}`;
  const competitors = Object.values(COMPETITORS);

  return (
    <Container>
      <section aria-labelledby="alt-title" className="pt-20 pb-20 sm:pt-32 sm:pb-28">
        <p className="cap text-muted-foreground">Alternatives</p>
        <RevealHeading as="h1" id="alt-title" className="mt-6 max-w-4xl text-display font-light" lines={['Leaving something?']} />
        <p className="mt-6 max-w-2xl text-lede text-pretty text-muted-foreground">
          Why people switch from each tool, when they should stay, and what a month of verified emails costs on the options. nvoke is on every
          list. So are two or three others.
        </p>
        <p className="cap mt-6 text-muted-foreground">
          nvoke: {free} free a month, then from {cheapest}
        </p>

        <ol className="mt-16 border-b sm:mt-24">
          {competitors.map((c, i) => (
            <li key={c.slug} className="border-t">
              <Link
                href={`/alternatives/${c.slug}`}
                className="group grid gap-2 py-6 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:grid-cols-[2.25rem_1fr_auto] sm:items-baseline sm:gap-8"
              >
                <span className="cap text-muted-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <span className="flex flex-col gap-1.5">
                  <span className="text-title font-light">{c.name} alternatives</span>
                  <span className="max-w-2xl text-[15px] text-pretty text-muted-foreground">{ONE_LINE[c.slug]}</span>
                  <span className="cap text-muted-foreground">
                    {fromPrice(c)}, read {c.readOn}
                  </span>
                </span>
                <span className="cap inline-flex items-center gap-2 whitespace-nowrap text-muted-foreground transition-colors group-hover:text-foreground">
                  <span aria-hidden="true" className="led group-hover:led-on" />
                  See options
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-10 text-[15px] text-muted-foreground">
          Want a calculator instead?{' '}
          <Link href="/vs" className="text-foreground underline underline-offset-4">
            Compare nvoke head to head
          </Link>
          , or try the{' '}
          <Link href="/tools" className="text-foreground underline underline-offset-4">
            free email tools
          </Link>
          .
        </p>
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
      </section>
    </Container>
  );
}
