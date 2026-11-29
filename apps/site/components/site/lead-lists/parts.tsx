import type { ReactNode } from 'react';
import Link from 'next/link';
import type { LeadListSummary } from '@nvoke/shared';
import { Figure, METER_SEGMENTS, Readout, ScreenMeter } from '@/components/mockups/parts';
import { RevealHeading } from '@/components/site/home/reveal';
import { Container } from '@/components/site/section';
import { ToolScreen } from '@/components/site/tools/screen';
import { leadListHref, share } from '@/lib/lead-lists';

/*
 * The parts of the lead list pages: the counts on the black display, the
 * hairline rows of lists, the breadcrumb and the attribution line.
 */

/** The three counts of one list on the dot matrix display. */
export function ListDisplay({ list }: { list: LeadListSummary }) {
  const lit = (n: number) => Math.round((n / Math.max(list.businesses, 1)) * METER_SEGMENTS);
  const ghost = '8'.repeat(Math.max(String(list.businesses).length, 2));
  const rows = [
    { label: 'Businesses with a website', value: list.businesses, note: `${list.cityName}, ${list.country}`, lit: METER_SEGMENTS },
    { label: 'Publish an email', value: list.withEmail, note: share(list.withEmail, list.businesses), lit: lit(list.withEmail) },
    { label: 'Verified with the mail server', value: list.verified, note: share(list.verified, list.businesses), lit: lit(list.verified) },
  ];
  return (
    <ToolScreen lamp="good" mode={list.tradeName} meta={list.cityName}>
      <div className="mt-8 grid gap-8 sm:grid-cols-3">
        {rows.map((r) => (
          <Readout key={r.label} label={r.label}>
            <div className="flex flex-col gap-3">
              <Figure value={r.value} ghost={ghost} className="text-5xl sm:text-6xl" />
              <ScreenMeter lit={r.lit} />
              <span className="cap text-screen-foreground/60 tabular-nums">{r.note}</span>
            </div>
          </Readout>
        ))}
      </div>
    </ToolScreen>
  );
}

/** Lists as hairline rows: the name on the left, the counts on the right. */
export function ListRows({ lists, label }: { lists: LeadListSummary[]; label: (l: LeadListSummary) => string }) {
  return (
    <ul className="border-b">
      {lists.map((l) => (
        <li key={`${l.trade}/${l.city}`} className="border-t">
          <Link
            href={leadListHref(l.trade, l.city)}
            className="grid grid-cols-[1fr_auto] items-baseline gap-4 py-4 outline-none transition-colors hover:bg-foreground/[0.035] focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <span className="min-w-0 text-[17px] text-pretty">{label(l)}</span>
            <span className="cap text-right text-muted-foreground tabular-nums">
              {l.businesses} found · {l.withEmail} with email
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export type Crumb = { name: string; href?: string };

export function Breadcrumb({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="cap flex flex-wrap items-center gap-2 text-muted-foreground">
        {crumbs.map((c, i) => (
          <li key={c.name} className="flex items-center gap-2">
            {i > 0 ? <span aria-hidden="true">/</span> : null}
            {c.href ? (
              <Link href={c.href} className="underline-offset-4 hover:text-foreground hover:underline">
                {c.name}
              </Link>
            ) : (
              <span aria-current="page" className="text-primary">
                {c.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The ODbL attribution and the way out, on every lead list page. */
export function Attribution() {
  return (
    <Container className="pb-16">
      <p className="cap border-t pt-6 text-muted-foreground">
        Business data ©{' '}
        <a href="https://www.openstreetmap.org/copyright" className="underline underline-offset-4 hover:text-foreground" rel="noopener">
          OpenStreetMap contributors
        </a>{' '}
        (ODbL). Counts are what nvoke has found so far.{' '}
        <Link href="/opt-out" className="underline underline-offset-4 hover:text-foreground">
          Opt a business out
        </Link>
        .
      </p>
    </Container>
  );
}

/** A section with a light headline and its content. */
export function ListSection({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 py-14 sm:py-20">
      <Container className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <div>
          <RevealHeading id={`${id}-title`} className="text-headline font-light" lines={[title]} />
          {intro ? <p className="mt-5 max-w-sm text-[15px] text-pretty text-muted-foreground">{intro}</p> : null}
        </div>
        <div>{children}</div>
      </Container>
    </section>
  );
}
