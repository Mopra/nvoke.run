import type { Metadata } from 'next';
import Link from 'next/link';
import { RevealHeading } from '@/components/site/home/reveal';
import { Container } from '@/components/site/section';
import { Button } from '@/components/ui/button';
import { formatCount, formatPrice, pricing } from '@/lib/pricing';
import { COMPETITORS, cheapestPaid, money } from '@/lib/vs';

const NAMES = Object.values(COMPETITORS).map((c) => c.name);

export const metadata: Metadata = {
  title: `nvoke vs ${NAMES.slice(0, 3).join(', ')} and ${NAMES.length - 3} more: honest comparisons`,
  description: `What a month of verified emails costs on nvoke and on ${NAMES.join(', ')}, with dated prices and a plain list of where each one wins.`,
  alternates: { canonical: '/vs' },
};

export default function VsIndexPage() {
  const free = formatCount(pricing.free.emailsPerMonth);
  const cheapest = `${formatPrice(pricing.cheapest.price)} a month for ${formatCount(pricing.cheapest.emailsPerMonth)}`;
  const competitors = Object.values(COMPETITORS);

  return (
    <Container>
      <section aria-labelledby="vs-title" className="pt-20 pb-20 sm:pt-32 sm:pb-28">
        <p className="cap text-muted-foreground">Compare</p>
        <RevealHeading as="h1" id="vs-title" className="mt-6 max-w-4xl text-display font-light" lines={['nvoke vs the rest.']} />
        <p className="mt-6 max-w-2xl text-lede text-pretty text-muted-foreground">
          What your volume costs on each, and a plain list of where they beat us. Looking for options instead?{' '}
          <Link href="/alternatives" className="text-foreground underline underline-offset-4">
            See the alternatives
          </Link>
          .
        </p>
        <p className="cap mt-6 text-muted-foreground">
          nvoke: {free} free a month, then from {cheapest}
        </p>

        <ol className="mt-16 border-b sm:mt-24">
          {competitors.map((c, i) => {
            const from = cheapestPaid(c);
            return (
              <li key={c.slug} className="border-t">
                <Link
                  href={`/vs/${c.slug}`}
                  className="group grid gap-2 py-6 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:grid-cols-[2.25rem_1fr_auto] sm:items-baseline sm:gap-8"
                >
                  <span className="cap text-muted-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                  <span className="flex flex-col gap-1.5">
                    <span className="text-title font-light">nvoke vs {c.name}</span>
                    <span className="max-w-2xl text-[15px] text-pretty text-muted-foreground">{c.creditNote}</span>
                    <span className="cap text-muted-foreground">
                      {from !== null ? `${c.name} paid plans from ${money(c, from)} a month, read ${c.readOn}` : `No published prices, checked ${c.readOn}`}
                    </span>
                  </span>
                  <span className="cap inline-flex items-center gap-2 whitespace-nowrap text-muted-foreground transition-colors group-hover:text-foreground">
                    <span aria-hidden="true" className="led group-hover:led-on" />
                    Compare
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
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
