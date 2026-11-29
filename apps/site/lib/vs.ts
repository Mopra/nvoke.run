// Competitor pricing for the /vs and /alternatives pages, read from each
// vendor's own pricing page on `readOn`. Update the numbers and the date
// together. A one-off trial is not a plan: only free allowances that refill
// every month are listed with a price of 0.

import { PLANS, planFor } from '@nvoke/shared';

export type VsPlan = {
  name: string;
  /** Credits per month on this plan. Infinity for "unlimited". */
  credits: number;
  /** Credits per month when paying yearly, when the vendor gives a different number. */
  annualCredits?: number;
  /** Price per month when paying month by month. null when not offered. */
  monthly: number | null;
  /** Price per month when paying a year up front. null when not listed. */
  annual: number | null;
  /** Priced per seat, with credits per seat (Apollo). */
  perSeat?: boolean;
  minSeats?: number;
};

export const SLUGS = [
  'hunter',
  'snov',
  'apollo',
  'zerobounce',
  'neverbounce',
  'rocketreach',
  'lusha',
  'skrapp',
  'voila-norbert',
  'seamless-ai',
  'kaspr',
  'findymail',
  'prospeo',
  'dropcontact',
  'anymail-finder',
] as const;

export type Slug = (typeof SLUGS)[number];

export type Competitor = {
  slug: Slug;
  name: string;
  /** What the product mainly is: a finder, a verifier for lists you have, or a people database. */
  kind: 'finder' | 'verifier' | 'database' | 'enrichment';
  currency: 'USD' | 'EUR';
  /** The vendor's pricing page. */
  source: string;
  /** ISO date the prices were read. */
  readOn: string;
  /** Credits one found-and-verified email costs on this vendor. */
  creditsPerEmail: number;
  /** One sentence on how we counted, shown next to the calculator. */
  creditNote: string;
  /** The free allowance, as the vendor states it. */
  freeTier: string;
  /** Set when a per-email price does not make sense for this vendor; says why. The page shows plans, no calculator. */
  noQuote?: string;
  plans: VsPlan[];
};

/** Approximate EUR to USD rate used to put euro prices next to nvoke's dollars. */
export const EUR_USD = 1.15;

const NOV = '2026-11-29';

export const COMPETITORS: Record<Slug, Competitor> = {
  hunter: {
    slug: 'hunter',
    name: 'Hunter',
    kind: 'finder',
    currency: 'EUR',
    source: 'https://hunter.io/pricing',
    readOn: '2026-10-17',
    creditsPerEmail: 1,
    creditNote:
      'Hunter charges 1 credit per email found and 0.5 per standalone verification. Paid plans include auto-verification, so we count 1 credit per verified email.',
    freeTier: '50 credits a month',
    plans: [
      { name: 'Free', credits: 50, monthly: 0, annual: 0 },
      { name: 'Starter', credits: 2_000, monthly: 49, annual: 34 },
      { name: 'Growth', credits: 10_000, monthly: 149, annual: 104 },
      { name: 'Scale', credits: 25_000, monthly: 299, annual: 209 },
    ],
  },
  snov: {
    slug: 'snov',
    name: 'Snov.io',
    kind: 'finder',
    currency: 'USD',
    source: 'https://snov.io/pricing',
    readOn: '2026-10-17',
    creditsPerEmail: 2,
    creditNote:
      'Snov.io charges 1 credit per prospect found and 1 credit per verification, so we count 2 credits for a found and verified email.',
    freeTier: '50 credits a month on the trial plan',
    plans: [
      { name: 'Trial', credits: 50, monthly: 0, annual: 0 },
      { name: 'Starter', credits: 1_000, monthly: 39, annual: 29.25 },
      { name: 'Pro S', credits: 5_000, monthly: 99, annual: 74.25 },
      { name: 'Pro M', credits: 20_000, monthly: 189, annual: null },
      { name: 'Pro L', credits: 50_000, monthly: 369, annual: null },
      { name: 'Ultra', credits: 100_000, monthly: 738, annual: null },
    ],
  },
  apollo: {
    slug: 'apollo',
    name: 'Apollo',
    kind: 'database',
    currency: 'USD',
    source: 'https://www.apollo.io/pricing',
    readOn: '2026-10-17',
    creditsPerEmail: 1,
    creditNote:
      'Apollo prices per seat and shares credits across seats. We count 1 credit per email and add seats when one seat is not enough.',
    freeTier: '75 credits a month',
    plans: [
      { name: 'Free', credits: 75, monthly: 0, annual: 0, perSeat: true },
      { name: 'Basic', credits: 2_500, monthly: 65, annual: 49, perSeat: true },
      { name: 'Professional', credits: 4_000, monthly: 99, annual: 79, perSeat: true },
      { name: 'Organization', credits: 6_000, monthly: null, annual: 119, perSeat: true, minSeats: 3 },
    ],
  },
  zerobounce: {
    slug: 'zerobounce',
    name: 'ZeroBounce',
    kind: 'verifier',
    currency: 'USD',
    source: 'https://www.zerobounce.net/email-validation-pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote:
      'ZeroBounce charges 1 credit per address checked, valid or not (unknown results are free), and 20 credits per email its finder returns. We count 1 credit per email, which assumes you already have the addresses.',
    freeTier: '100 validation credits and 10 finder searches a month',
    plans: [
      { name: 'Freemium', credits: 100, monthly: 0, annual: 0 },
      { name: 'Pay as you go', credits: 2_000, monthly: 39, annual: null },
      { name: 'ONE 10k', credits: 10_000, monthly: 99, annual: null },
      { name: 'ONE 25k', credits: 25_000, monthly: 199, annual: null },
      { name: 'ONE 50k', credits: 50_000, monthly: 379, annual: null },
      { name: 'ONE 100k', credits: 100_000, monthly: 449, annual: null },
      { name: 'ONE 250k', credits: 250_000, monthly: 999, annual: null },
    ],
  },
  neverbounce: {
    slug: 'neverbounce',
    name: 'NeverBounce',
    kind: 'verifier',
    currency: 'USD',
    source: 'https://neverbounce.com/pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote:
      'NeverBounce charges 1 credit per address checked, valid or not, and has no finder. We count 1 credit per email, which assumes you already have the addresses. Pay as you go credits expire after 12 months.',
    freeTier: 'test credits on sign-up, no monthly allowance',
    plans: [
      { name: 'Pay as you go 1k', credits: 1_000, monthly: 8, annual: null },
      { name: 'Pay as you go 5k', credits: 5_000, monthly: 40, annual: null },
      { name: 'Growth 10k', credits: 10_000, monthly: 49, annual: null },
      { name: 'Pay as you go 25k', credits: 25_000, monthly: 125, annual: null },
      { name: 'Growth 50k', credits: 50_000, monthly: 99, annual: null },
      { name: 'Growth 100k', credits: 100_000, monthly: 159, annual: null },
      { name: 'Growth 250k', credits: 250_000, monthly: 249, annual: null },
    ],
  },
  rocketreach: {
    slug: 'rocketreach',
    name: 'RocketReach',
    kind: 'database',
    currency: 'USD',
    source: 'https://rocketreach.co/pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote:
      'RocketReach uses a lookup only when it finds a verified email or phone. Yearly plans have unlimited lookups but cap exports, so we count one export per email and spread the yearly cap over 12 months.',
    freeTier: '5 lookups on a free account',
    plans: [
      { name: 'Essentials', credits: 100, annualCredits: 100, monthly: 39, annual: 19 },
      { name: 'Pro', credits: 250, annualCredits: 300, monthly: 79, annual: 52 },
      { name: 'Ultimate', credits: 1_000, annualCredits: 1_666, monthly: 169, annual: 115 },
    ],
  },
  lusha: {
    slug: 'lusha',
    name: 'Lusha',
    kind: 'database',
    currency: 'USD',
    source: 'https://www.lusha.com/pricing/',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote: 'Lusha charges 1 credit per email revealed and 5 per phone number. We count 1 credit per email.',
    freeTier: '40 credits a month',
    plans: [
      { name: 'Free', credits: 40, monthly: 0, annual: 0 },
      { name: 'Starter', credits: 400, monthly: 49.9, annual: 37.45 },
      { name: 'Pro', credits: 600, monthly: 69.9, annual: 52.45 },
      { name: 'Premium', credits: 3_400, monthly: 399.9, annual: 299.95 },
    ],
  },
  skrapp: {
    slug: 'skrapp',
    name: 'Skrapp',
    kind: 'finder',
    currency: 'USD',
    source: 'https://skrapp.io/pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote:
      'Skrapp charges 1 credit per email marked valid or catch-all, and nothing for invalid or unknown. We count 1 credit per email. Yearly prices were a Black Friday offer when we looked, so we show monthly only.',
    freeTier: '50 credits, 1 user',
    plans: [
      { name: 'Professional 2K', credits: 2_000, monthly: 39, annual: null },
      { name: 'Professional 5K', credits: 5_000, monthly: 99, annual: null },
      { name: 'Professional 10K', credits: 10_000, monthly: 129, annual: null },
      { name: 'Professional 25K', credits: 25_000, monthly: 199, annual: null },
      { name: 'Enterprise 50K', credits: 50_000, monthly: 349, annual: null },
      { name: 'Enterprise 100K', credits: 100_000, monthly: 599, annual: null },
    ],
  },
  'voila-norbert': {
    slug: 'voila-norbert',
    name: 'Voila Norbert',
    kind: 'finder',
    currency: 'USD',
    source: 'https://www.voilanorbert.com/pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote: 'Voila Norbert charges 1 lead per email found, and searches that find nothing are free. We count 1 lead per email.',
    freeTier: '50 credits once, on sign-up',
    plans: [
      { name: 'Valet', credits: 1_000, monthly: 49, annual: 39 },
      { name: 'Butler', credits: 5_000, monthly: 99, annual: 79 },
      { name: 'Advisor', credits: 15_000, monthly: 249, annual: 199 },
      { name: 'Counselor', credits: 50_000, monthly: 499, annual: 399 },
    ],
  },
  'seamless-ai': {
    slug: 'seamless-ai',
    name: 'Seamless.AI',
    kind: 'database',
    currency: 'USD',
    source: 'https://seamless.ai/pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote: 'Seamless.AI does not publish prices. Its pricing page is a form to book a demo.',
    freeTier: 'a free plan, allowance not on the pricing page',
    noQuote: 'Seamless.AI publishes no prices, so there is nothing to put in a calculator. Book their demo and compare the quote with the nvoke numbers on this page.',
    plans: [],
  },
  kaspr: {
    slug: 'kaspr',
    name: 'Kaspr',
    kind: 'database',
    currency: 'USD',
    source: 'https://www.kaspr.io/pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote:
      'Kaspr prices per user. Paid plans include unlimited B2B emails under a fair use policy, and phone numbers and direct emails use separate credits.',
    freeTier: '15 B2B email, 5 phone and 5 direct email credits',
    noQuote:
      'Kaspr sells seats with unlimited B2B emails under a fair use policy, one LinkedIn profile at a time, so a price per email does not apply. Compare seats and the work you do by hand instead.',
    plans: [
      { name: 'Free', credits: 15, monthly: 0, annual: 0, perSeat: true },
      { name: 'Starter', credits: Number.POSITIVE_INFINITY, monthly: 65, annual: 49, perSeat: true },
      { name: 'Business', credits: Number.POSITIVE_INFINITY, monthly: 99, annual: 79, perSeat: true },
    ],
  },
  findymail: {
    slug: 'findymail',
    name: 'Findymail',
    kind: 'finder',
    currency: 'USD',
    source: 'https://www.findymail.com/pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote:
      'Findymail’s main plans are usage based with limits it does not publish. We use its credit-based Starter plan: 1 credit per verified email, nothing when no email is found.',
    freeTier: '10 credits once, on sign-up',
    plans: [{ name: 'Starter (credits)', credits: 5_000, monthly: 99, annual: null }],
  },
  prospeo: {
    slug: 'prospeo',
    name: 'Prospeo',
    kind: 'database',
    currency: 'USD',
    source: 'https://prospeo.io/pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote:
      'Prospeo charges 1 credit per verified email and 10 per mobile number, per user. Credits reset each cycle. We count 1 credit per email on monthly billing.',
    freeTier: '100 credits a month',
    plans: [
      { name: 'Free', credits: 100, monthly: 0, annual: 0 },
      { name: 'Starter', credits: 2_000, monthly: 49, annual: null },
      { name: 'Growth', credits: 5_000, monthly: 99, annual: null },
      { name: 'Pro', credits: 15_000, monthly: 249, annual: null },
    ],
  },
  dropcontact: {
    slug: 'dropcontact',
    name: 'Dropcontact',
    kind: 'enrichment',
    currency: 'EUR',
    source: 'https://www.dropcontact.com/pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote:
      'Dropcontact charges 1 credit per email found and returns the credit when it finds none. It enriches contacts you already have a name and company for. Prices are the Starter plan.',
    freeTier: '50 credits once, on sign-up',
    plans: [
      { name: 'Starter 500', credits: 500, monthly: 29, annual: 24 },
      { name: 'Starter 1,500', credits: 1_500, monthly: 59, annual: 49 },
      { name: 'Starter 4,000', credits: 4_000, monthly: 79, annual: 66 },
      { name: 'Starter 11,000', credits: 11_000, monthly: 199, annual: 166 },
      { name: 'Starter 22,000', credits: 22_000, monthly: 399, annual: 333 },
      { name: 'Starter 33,000', credits: 33_000, monthly: 599, annual: 499 },
      { name: 'Starter 66,000', credits: 66_000, monthly: 1_169, annual: 974 },
    ],
  },
  'anymail-finder': {
    slug: 'anymail-finder',
    name: 'Anymail Finder',
    kind: 'finder',
    currency: 'EUR',
    source: 'https://anymailfinder.com/pricing',
    readOn: NOV,
    creditsPerEmail: 1,
    creditNote:
      'Anymail Finder charges 1 credit per person search, only when it returns a verified email. We count 1 credit per email.',
    freeTier: '100 credits on a 7 day trial',
    plans: [
      { name: '400', credits: 400, monthly: 26, annual: 17 },
      { name: '1k', credits: 1_000, monthly: 39, annual: 26 },
      { name: '2k', credits: 2_000, monthly: 69, annual: 46 },
      { name: '5k', credits: 5_000, monthly: 129, annual: 86 },
      { name: '10k', credits: 10_000, monthly: 179, annual: 119 },
      { name: '25k', credits: 25_000, monthly: 259, annual: 173 },
      { name: '50k', credits: 50_000, monthly: 449, annual: 300 },
      { name: '100k', credits: 100_000, monthly: 719, annual: 481 },
    ],
  },
};

export function isSlug(s: string): s is Slug {
  return (SLUGS as readonly string[]).includes(s);
}

export type Quote = { plan: string; seats: number; price: number } | null;

/** The cheapest way to buy `emails` verified emails a month from `c`, or null above its published plans. */
export function quote(c: Competitor, emails: number, billing: 'monthly' | 'annual'): Quote {
  if (c.noQuote) return null;
  const need = emails * c.creditsPerEmail;
  let best: Quote = null;
  for (const p of c.plans) {
    const yearly = billing === 'annual' && p.annual !== null;
    const price = yearly ? p.annual : p.monthly;
    if (price === null) continue;
    const credits = yearly ? (p.annualCredits ?? p.credits) : p.credits;
    const minSeats = p.minSeats ?? 1;
    let seats = minSeats;
    if (p.perSeat && price > 0) {
      seats = Math.max(minSeats, Math.ceil(need / credits));
    } else if (need > credits) {
      continue;
    }
    const total = Math.round(seats * price * 100) / 100;
    if (!best || total < best.price) best = { plan: p.name, seats, price: total };
  }
  return best;
}

/** nvoke's price for `emails` verified emails a month, or null above its top self-serve plan. */
export function nvokeQuote(emails: number): { plan: string; price: number } | null {
  const key = planFor(emails);
  const meta = PLANS[key];
  if (meta.emailsPerMonth < emails) return null;
  return { plan: key === 'free' ? 'Free' : `${meta.emailsPerMonth.toLocaleString('en-US')} a month`, price: meta.priceUsd };
}

export function toUsd(c: Competitor, amount: number): number {
  return c.currency === 'EUR' ? amount * EUR_USD : amount;
}

/** What `emails` verified emails a month cost on `c` in USD, monthly billing, or null when unpublished. */
export function monthlyUsd(c: Competitor, emails: number): number | null {
  const q = quote(c, emails, 'monthly');
  return q ? Math.round(toUsd(c, q.price) * 100) / 100 : null;
}

/** The same for nvoke. */
export function nvokeMonthlyUsd(emails: number): number | null {
  return nvokeQuote(emails)?.price ?? null;
}

/** The cheapest paid plan a vendor lists, in its own currency, or null. */
export function cheapestPaid(c: Competitor): number | null {
  const prices = c.plans.map((p) => p.monthly ?? p.annual).filter((p): p is number => p !== null && p > 0);
  return prices.length ? Math.min(...prices) : null;
}

export function money(c: Competitor, amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: c.currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}
