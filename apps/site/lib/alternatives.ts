// The /alternatives pages: who leaves each tool and why, and a short list of
// real options with prices computed from lib/vs.ts. No number here is typed
// by hand: prices come from the dated competitor plans and nvoke's ladder.

import { COMPETITORS, SLUGS, cheapestPaid, money, monthlyUsd, nvokeMonthlyUsd, type Competitor, type Slug } from './vs';

export type Alternative = {
  /** Who switches away and why, in two or three sentences. */
  why: string;
  /** When staying is the right call. Said plainly. */
  stayIf: string;
  /** Two or three other tools worth a look, besides nvoke. */
  options: Slug[];
  /** One question specific to this tool. */
  faq: { q: string; a: string };
};

/** One line per tool, used wherever it shows up as an option. Facts from its pricing page. */
export const ONE_LINE: Record<Slug, string> = {
  hunter: 'Finder, verifier and cold email sender in one, with a Chrome extension.',
  snov: 'Finder plus drip campaigns and LinkedIn automation. Finding and verifying are separate credits.',
  apollo: 'People database with phone numbers, sequences and a dialer. Priced per seat.',
  zerobounce: 'List verifier with inbox placement and blacklist tools. Charges for every address checked.',
  neverbounce: 'Cheap list verifier with CRM auto-sync. Does not find emails.',
  rocketreach: 'People database with emails and phones. Yearly plans cap exports per year.',
  lusha: 'Emails and phone numbers for named people, with a LinkedIn extension.',
  skrapp: 'Finder for LinkedIn and Sales Navigator lists. Charges for valid and catch-all results.',
  'voila-norbert': 'Finds an email from a name and a company. Unlimited team members, credits roll over.',
  'seamless-ai': 'Sales database with phones and intent data. Prices only through a demo.',
  kaspr: 'LinkedIn extension with phone numbers. Per seat, unlimited B2B emails under fair use.',
  findymail: 'Finder and verifier for cold email teams, with a bounce guarantee.',
  prospeo: 'People database with verified emails and mobile numbers, priced per user.',
  dropcontact: 'Enriches and cleans CRM contacts on EU servers. Charges only when it finds an email.',
  'anymail-finder': 'Person, company and decision maker search. Charges only for verified emails.',
};

export const ALTERNATIVES: Record<Slug, Alternative> = {
  hunter: {
    why: 'People leave Hunter over price per email once volume grows. If you only need verified addresses, much of what you pay for is the outreach suite around them.',
    stayIf: 'You send your campaigns from Hunter and want finding and sending in one tool.',
    options: ['anymail-finder', 'voila-norbert', 'snov'],
    faq: {
      q: 'Is there a Hunter alternative that only charges for valid emails?',
      a: 'nvoke charges only when the mailbox check says valid. Anymail Finder and Voila Norbert also charge only on success.',
    },
  },
  snov: {
    why: 'Snov.io bills finding and verifying as separate credits, so a verified email costs two. Teams that do not use its campaigns or LinkedIn automation end up paying for them anyway.',
    stayIf: 'You run drip campaigns and LinkedIn automation from Snov.io and like having it all in one place.',
    options: ['hunter', 'skrapp', 'findymail'],
    faq: {
      q: 'Why does a verified email cost two credits on Snov.io?',
      a: 'Its pricing page charges 1 credit per prospect found and 1 per verification. nvoke charges once, and only for valid results.',
    },
  },
  apollo: {
    why: 'Apollo is priced per seat, and each seat comes with a fixed number of credits. People who mainly need emails for small and local businesses want something lighter and cheaper per email.',
    stayIf: 'Your team lives in Apollo for sequences, the dialer and phone numbers of named people.',
    options: ['rocketreach', 'prospeo', 'lusha'],
    faq: {
      q: 'Is there an Apollo alternative without per-seat pricing?',
      a: 'nvoke has one plan per account, priced by verified emails. Anyone on the account uses the same allowance.',
    },
  },
  zerobounce: {
    why: 'ZeroBounce verifies lists you already have and charges for every address, bad ones included. People who also need to find the addresses end up paying a finder and a verifier.',
    stayIf: 'You have a large list to clean and want inbox placement tests and blacklist monitoring with it.',
    options: ['neverbounce', 'hunter', 'anymail-finder'],
    faq: {
      q: 'Is nvoke a ZeroBounce replacement for list cleaning?',
      a: 'Not for big existing lists. nvoke finds and verifies new addresses. For cleaning a list you own, NeverBounce or ZeroBounce fits better.',
    },
  },
  neverbounce: {
    why: 'NeverBounce only verifies. People who keep buying lists to feed it, then paying to check every address, look for a tool that finds verified emails in one step.',
    stayIf: 'You already have the addresses and want the cheapest cleaning at volume.',
    options: ['zerobounce', 'voila-norbert', 'anymail-finder'],
    faq: {
      q: 'Is NeverBounce cheaper than nvoke?',
      a: 'At high volumes, per address checked, yes. It does less: it does not find the address, and it charges for invalid ones too.',
    },
  },
  rocketreach: {
    why: 'RocketReach caps exports on its yearly plans and charges far more per email than a finder. People who need lists of companies, not profiles of people, switch for volume and price.',
    stayIf: 'You need named people with phone numbers and personal emails.',
    options: ['apollo', 'prospeo', 'lusha'],
    faq: {
      q: 'Does nvoke cap exports?',
      a: 'No. Every verified email in your allowance can be exported as CSV or pulled through the API.',
    },
  },
  lusha: {
    why: 'Lusha’s credits cost more per email than a finder’s, and a phone number uses five. People building lists of companies, rather than revealing one profile at a time, switch for price.',
    stayIf: 'You need phone numbers and direct dials for named people.',
    options: ['apollo', 'kaspr', 'prospeo'],
    faq: {
      q: 'Is there a Lusha alternative for bulk email lists?',
      a: 'nvoke builds lists from a trade and a place and returns every company with a verified inbox, as CSV or API.',
    },
  },
  skrapp: {
    why: 'Skrapp is built around LinkedIn lists and charges for catch-all results. People who start from a market rather than a LinkedIn search, or want the API without an Enterprise plan, switch.',
    stayIf: 'Your prospects come from Sales Navigator and you want the extension right there.',
    options: ['hunter', 'findymail', 'anymail-finder'],
    faq: {
      q: 'Which Skrapp alternatives do not charge for catch-all emails?',
      a: 'nvoke does not charge for catch-all results. A catch-all domain accepts any address, so it is not a verified email.',
    },
  },
  'voila-norbert': {
    why: 'Norbert needs a name and a company for every search. People who need the list itself, not just the email for a name they have, look elsewhere.',
    stayIf: 'You already have names and companies and want a simple finder with unlimited team members.',
    options: ['hunter', 'anymail-finder', 'findymail'],
    faq: {
      q: 'Is there a Voila Norbert alternative with a free monthly plan?',
      a: 'nvoke’s free plan refills every month. Hunter has one too. Norbert gives free credits once.',
    },
  },
  'seamless-ai': {
    why: 'Seamless.AI does not publish prices and sells through a demo. People who want to see the price and pay with a card switch.',
    stayIf: 'Your company buys through a sales process and wants phone numbers and intent data for a whole team.',
    options: ['apollo', 'rocketreach', 'lusha'],
    faq: {
      q: 'Which Seamless.AI alternatives publish their prices?',
      a: 'All the tools on this page do. nvoke’s full ladder is on its pricing page.',
    },
  },
  kaspr: {
    why: 'Kaspr works one LinkedIn profile at a time and is priced per seat. People who need hundreds of companies at once, or businesses that are not on LinkedIn, switch.',
    stayIf: 'Your reps prospect on LinkedIn and need phone numbers there.',
    options: ['lusha', 'prospeo', 'apollo'],
    faq: {
      q: 'Is there a Kaspr alternative that is not a LinkedIn extension?',
      a: 'nvoke runs in the browser, as a desktop app or over the API, and reads company websites, not LinkedIn.',
    },
  },
  findymail: {
    why: 'Findymail’s main plans are usage based and do not publish their limits, and they start at $99 a month. People who want a known number of emails for less switch.',
    stayIf: 'You run cold email at agency scale and want a bounce guarantee and native pushes to your sender.',
    options: ['prospeo', 'anymail-finder', 'hunter'],
    faq: {
      q: 'Is there a cheaper Findymail alternative?',
      a: 'The table on this page compares the price of 1,000 and 10,000 verified emails a month across the options, from their published plans.',
    },
  },
  prospeo: {
    why: 'Prospeo prices per user. People who need company inboxes for local and small businesses, not people by title, switch.',
    stayIf: 'You search people by title, intent and job changes and want mobile numbers.',
    options: ['apollo', 'findymail', 'rocketreach'],
    faq: {
      q: 'Prospeo has a bigger free plan. Why switch?',
      a: 'If the free plan is all you need, do not. On paid plans nvoke costs less per verified email and has no per-user price.',
    },
  },
  dropcontact: {
    why: 'Dropcontact enriches contacts you already have. People who need new companies to contact, not cleaner CRM records, switch.',
    stayIf: 'You want CRM cleanup, deduplication and job change tracking inside HubSpot, Pipedrive or Salesforce.',
    options: ['anymail-finder', 'hunter', 'findymail'],
    faq: {
      q: 'Is there a GDPR-minded Dropcontact alternative?',
      a: 'nvoke reads only what companies publish on their own sites, and lets anyone opt out an address or a whole domain at /opt-out.',
    },
  },
  'anymail-finder': {
    why: 'Anymail Finder is priced in euros and costs more per email than nvoke at every plan size. People who start from a market rather than a list of names switch.',
    stayIf: 'You search by person name or decision maker role at companies you already picked.',
    options: ['hunter', 'findymail', 'voila-norbert'],
    faq: {
      q: 'Does nvoke find decision makers by role?',
      a: 'No. nvoke finds the addresses a company publishes. Anymail Finder’s decision maker search is the better tool for that.',
    },
  },
};

/** Volumes for the price table: a small month and a big one. */
export const TABLE_VOLUMES = [1_000, 10_000] as const;

export type PriceRow = {
  name: string;
  slug: Slug | 'nvoke';
  /** USD a month for each of TABLE_VOLUMES, monthly billing, or null when not published. */
  prices: (number | null)[];
  /** USD per 1,000 verified emails at each volume. */
  perThousand: (number | null)[];
};

function row(name: string, slug: PriceRow['slug'], priceAt: (n: number) => number | null): PriceRow {
  const prices = TABLE_VOLUMES.map(priceAt);
  return {
    name,
    slug,
    prices,
    perThousand: prices.map((p, i) => (p === null ? null : Math.round((p / TABLE_VOLUMES[i]!) * 1000 * 100) / 100)),
  };
}

/** nvoke, the tool itself, then its listed options. */
export function priceRows(slug: Slug): PriceRow[] {
  const c = COMPETITORS[slug];
  const others = ALTERNATIVES[slug].options.map((s) => COMPETITORS[s]);
  return [
    row('nvoke', 'nvoke', nvokeMonthlyUsd),
    ...[c, ...others].map((o) => row(o.name, o.slug, (n) => monthlyUsd(o, n))),
  ];
}

/** "from $49 a month", or how the tool sells when it publishes no paid plan. */
export function fromPrice(c: Competitor): string {
  const p = cheapestPaid(c);
  return p === null ? 'Prices on request' : `Paid from ${money(c, p)} a month`;
}

/** The cheapest tool on the page at `emails` a month, by published monthly prices. */
export function cheapestAt(slug: Slug, emails: (typeof TABLE_VOLUMES)[number]): PriceRow | null {
  const i = TABLE_VOLUMES.indexOf(emails);
  const priced = priceRows(slug).filter((r) => r.prices[i] !== null);
  if (!priced.length) return null;
  return priced.reduce((a, b) => (b.prices[i]! < a.prices[i]! ? b : a));
}

export const ALTERNATIVE_SLUGS = SLUGS;
