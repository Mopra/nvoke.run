// The words on each /vs page. Facts about a competitor come from its pricing
// page on the date in lib/vs.ts. "theyWin" is said plainly: if they are the
// better pick for something, the page says so.

import { formatCount, formatPrice, pricing } from '@/lib/pricing';
import type { Slug } from '@/lib/vs';

export type VsContent = {
  headline: string;
  intro: string;
  /** Where the competitor is the better pick. Say it plainly. */
  theyWin: string[];
  weWin: string[];
  faq: { q: string; a: string }[];
};

const free = formatCount(pricing.free.emailsPerMonth);
const cheapest = `${formatPrice(pricing.cheapest.price)} a month`;
const PAY_ON_VALID =
  'You pay for verified emails only. Invalid, risky, catch-all and unknown results are free, and an address you already paid for is not charged again for 12 months.';
const EVERY_FEATURE = 'Every feature is on every plan, including the API and the MCP server for AI agents. The plan only sets the monthly allowance.';
const FROM_THE_SITE = 'Emails come from the company’s own website and are checked with its mail server, so they are as fresh as the site.';

export const VS_CONTENT: Record<Slug, VsContent> = {
  hunter: {
    headline: 'nvoke vs Hunter',
    intro:
      'Both find work emails for a company. Hunter is a mature all-round outreach tool. nvoke is cheaper per verified email and bills only for addresses that pass the mailbox check.',
    theyWin: [
      'A Chrome extension, a Discover database with filters and a built-in sequence sender for cold email campaigns.',
      'A longer track record and more integrations. If you want one tool to find and send, Hunter does both.',
      'You can connect your own email accounts and run outreach from the same place.',
    ],
    weWin: [
      PAY_ON_VALID,
      EVERY_FEATURE,
      'Emails come from the company’s own website and are checked with its mail server.',
      'In your browser with nothing to install, or as nvoke Desktop if you want hotkeys and a local copy.',
    ],
    faq: [
      {
        q: 'Is Hunter’s free plan better than yours?',
        a: `Hunter’s free plan gives 50 credits a month. Ours gives ${free} verified emails a month with every feature and no card. They are close, so try both on your own list.`,
      },
      {
        q: 'Does nvoke send campaigns like Hunter?',
        a: 'No. nvoke finds and verifies, then you export a CSV or use the API. Send with whatever you already use.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From the plans on Hunter’s pricing page on the date shown under the calculator, assuming one credit per verified email. Hunter charges in euros, so the saving uses an approximate exchange rate.',
      },
    ],
  },
  snov: {
    headline: 'nvoke vs Snov.io',
    intro:
      'Snov.io bundles a finder, a verifier, drip campaigns and LinkedIn automation. nvoke does the finding and verifying only, and charges one price for both.',
    theyWin: [
      'Drip campaigns, email warm-up and LinkedIn automation in the same account.',
      'If you want the whole outreach stack from one vendor, Snov.io covers more of it.',
    ],
    weWin: [
      'One charge per verified email. On Snov.io, finding and verifying are separate credits, so a verified email costs two.',
      'Failed checks are free: invalid, risky, catch-all and unknown results never use your allowance.',
      'Every feature on every plan, including API access and export, which Snov.io’s trial plan leaves out.',
      `Plans from ${cheapest}, where Snov.io starts at $39.`,
    ],
    faq: [
      {
        q: 'Why do you count two credits per email for Snov.io?',
        a: 'Their pricing page says each email verification and each prospect costs 1 credit. If you only need to verify addresses you already have, the real gap is smaller. Enter half the number in the calculator to see it.',
      },
      {
        q: 'Do you have LinkedIn automation?',
        a: 'No. nvoke does not touch LinkedIn. It finds companies and their published emails.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From the plans on Snov.io’s pricing page on the date shown under the calculator. Yearly prices are only shown where Snov.io lists a yearly saving.',
      },
    ],
  },
  apollo: {
    headline: 'nvoke vs Apollo',
    intro:
      'Apollo is a sales platform with a huge people database, sequences and a dialer. nvoke is a smaller, cheaper tool for one job: verified company emails.',
    theyWin: [
      'A large database of people, with titles, filters and phone numbers. nvoke has no phone numbers.',
      'Sequences, a dialer, CRM sync and intent data in one platform for a sales team.',
    ],
    weWin: [
      'No per-seat pricing. One plan for everyone, priced by verified emails.',
      'You pay only when the mailbox check says an address is valid.',
      'Emails come from the company’s own website, not from a database that may be old.',
      'A plain API and an MCP server, on every plan including free.',
    ],
    faq: [
      {
        q: 'Does Apollo’s database have people I will not find with nvoke?',
        a: 'Yes. Apollo lists individuals by role. nvoke finds the addresses a company publishes itself. If you need a named VP of sales at a big company, use Apollo. If you need the contact email of a small business, nvoke fits.',
      },
      {
        q: 'How do you compare per-seat plans?',
        a: 'The calculator adds Apollo seats until the credits cover the volume, one credit per email. Organization needs at least three seats.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From the plans on Apollo’s pricing page on the date shown under the calculator, for both monthly and yearly billing.',
      },
    ],
  },
  zerobounce: {
    headline: 'nvoke vs ZeroBounce',
    intro:
      'ZeroBounce cleans lists you already have. nvoke finds the emails and verifies them in one step, and charges only for the ones that pass.',
    theyWin: [
      'You already have a list and only need it cleaned. A verifier is the right tool for that, and ZeroBounce is a good one.',
      'Deliverability tools around the check: inbox placement tests, blacklist monitoring, DMARC monitoring and warm-up on the ONE plan.',
      '100 free validations every month, and unknown results are never charged.',
    ],
    weWin: [
      'nvoke finds the address too. Search a trade and a city and you get companies with their verified emails, not just a status for an email you brought.',
      'ZeroBounce charges for every address it checks, bad ones included. nvoke charges only for valid ones.',
      'Finding an email on ZeroBounce costs 20 credits a hit. On nvoke a found and verified email is one from your allowance.',
      EVERY_FEATURE,
    ],
    faq: [
      {
        q: 'Can I use nvoke just to verify a list I already have?',
        a: 'For a few addresses, yes: the free email verifier under /tools checks one at a time. For cleaning a big existing list, a dedicated verifier like ZeroBounce is the better fit.',
      },
      {
        q: 'Why is the calculator comparing a verifier with a finder?',
        a: 'Because many people buy a finder and then a verifier on top. The calculator shows what verifying the same number of addresses costs on ZeroBounce. Add the cost of finding them somewhere else to get the full bill.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From the ZeroBounce ONE monthly tiers and the smallest pay as you go pack on their pricing page, one credit per address. Larger pay as you go packs are priced at checkout, not on the page.',
      },
    ],
  },
  neverbounce: {
    headline: 'nvoke vs NeverBounce',
    intro:
      'NeverBounce verifies and cleans lists. It does not find emails. nvoke finds them on the company’s own site and verifies them before you pay.',
    theyWin: [
      'Cleaning a big list you already own is cheap: from $0.008 an address, less at volume. At high volumes it costs less than nvoke, because it does less.',
      '80+ integrations and CRM auto-sync on the Growth plan, so new signups get checked without you uploading anything.',
      'Typo fixing (gmai to gmail) and list cleaning in parallel.',
    ],
    weWin: [
      'nvoke finds the address in the first place. NeverBounce needs you to bring it.',
      'NeverBounce charges for every address checked, valid or not. nvoke charges only for valid ones.',
      `${free} verified emails a month free, every month, with the API.`,
      FROM_THE_SITE,
    ],
    faq: [
      {
        q: 'Should I use NeverBounce or nvoke?',
        a: 'If you have the addresses and need them cleaned, NeverBounce. If you need the addresses, nvoke, and you will not need a second verifier after it.',
      },
      {
        q: 'Why is NeverBounce cheaper at some volumes?',
        a: 'Checking an address you already have is less work than finding it. The calculator says so when it happens.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From the pay as you go packs and Growth tiers on NeverBounce’s pricing page, one credit per address, taking whichever is cheaper for the volume.',
      },
    ],
  },
  rocketreach: {
    headline: 'nvoke vs RocketReach',
    intro:
      'RocketReach is a database of people with emails and phone numbers. nvoke finds the emails companies publish on their own sites, and costs a fraction per email.',
    theyWin: [
      'You need a named person: a role at a big company, a personal email, a mobile number. RocketReach has the profiles and nvoke does not.',
      'Phone numbers on Pro and up, plus org charts, technographics and intent data.',
      'Salesforce, HubSpot, Outreach and Salesloft integrations and sequences in the same tool.',
    ],
    weWin: [
      `Volume. RocketReach’s yearly plans cap exports at 1,200 to 20,000 a year. nvoke’s top plan is ${formatCount(pricing.top.emailsPerMonth)} verified emails a month.`,
      PAY_ON_VALID,
      'Search by trade and place, like plumbers in Leeds, and get every company with a published inbox. Good for local and small business lists a people database covers thinly.',
      EVERY_FEATURE,
    ],
    faq: [
      {
        q: 'Is a lookup the same as a verified email?',
        a: 'Close. RocketReach uses a lookup when it finds a verified email or phone and refunds it otherwise. We count one lookup or export per email.',
      },
      {
        q: 'Does nvoke have phone numbers?',
        a: 'No. Emails only.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From RocketReach’s monthly and yearly plans on the date shown. Yearly plans have unlimited lookups but cap exports per year, so we spread the cap over 12 months.',
      },
    ],
  },
  lusha: {
    headline: 'nvoke vs Lusha',
    intro:
      'Lusha reveals emails and phone numbers for people in its database. nvoke finds company emails from their websites, many times cheaper per email.',
    theyWin: [
      'Phone numbers and direct dials. nvoke has none.',
      'A Chrome extension that works on LinkedIn profiles and in your CRM.',
      'Named decision makers at mid and large companies.',
    ],
    weWin: [
      'Price per email. Lusha’s Starter is 400 credits for $49.90 a month. nvoke’s cheapest paid plan covers far more for less.',
      PAY_ON_VALID,
      'Built for lists, not one profile at a time: a search returns hundreds of companies with verified inboxes, as CSV or API.',
      EVERY_FEATURE,
    ],
    faq: [
      {
        q: 'Lusha has a free plan. Which is bigger?',
        a: `Lusha gives 40 credits a month. nvoke gives ${free} verified emails a month. Neither needs a card.`,
      },
      {
        q: 'Can nvoke find a specific person?',
        a: 'Only if the company publishes that person’s address. nvoke reads the company’s own site. For a named person at a big company, Lusha is the better tool.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From Lusha’s plans on the date shown, 1 credit per email. Phone numbers cost 5 credits on Lusha and are not part of the comparison.',
      },
    ],
  },
  skrapp: {
    headline: 'nvoke vs Skrapp',
    intro:
      'Skrapp finds emails from LinkedIn and Sales Navigator and from company websites. nvoke starts from the trade and the place, and charges less per email.',
    theyWin: [
      'LinkedIn, Sales Navigator and Recruiter extensions. If your list lives on LinkedIn, Skrapp reads it there.',
      'Credits roll over on paid plans, and team seats are included.',
      'Large plans up to 500,000 credits a month.',
    ],
    weWin: [
      'Skrapp charges for catch-all results. nvoke does not, because a catch-all is not a verified email.',
      'You do not need a LinkedIn list to start. Type a trade and a city and nvoke finds the companies first.',
      `Cheaper at every volume we checked, from ${cheapest}.`,
      'API and MCP on every plan. Skrapp keeps the API for Enterprise.',
    ],
    faq: [
      {
        q: 'Does Skrapp charge for invalid emails?',
        a: 'No. Skrapp charges for valid and catch-all results only. nvoke charges for valid only.',
      },
      {
        q: 'Does nvoke work on LinkedIn?',
        a: 'No. nvoke reads company websites, not LinkedIn.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From Skrapp’s regular monthly prices on the date shown. A Black Friday offer was running, so we left the discounted and yearly prices out.',
      },
    ],
  },
  'voila-norbert': {
    headline: 'nvoke vs Voila Norbert',
    intro:
      'Voila Norbert finds an email from a name and a company. nvoke finds the companies and their emails from a trade and a place. Both charge only on success.',
    theyWin: [
      'You already know the person’s name and company. That is Norbert’s whole job, and it does it well.',
      'Unlimited team members on every plan and credits that roll over.',
      'Cheap pay as you go bulk verification, from $0.003 an address.',
    ],
    weWin: [
      'No names needed. nvoke builds the list for you from a trade and a place.',
      `Cheaper per found email at every plan size, from ${cheapest}.`,
      `A free plan that refills: ${free} verified emails every month. Norbert gives 50 credits once.`,
      FROM_THE_SITE,
    ],
    faq: [
      {
        q: 'Does Voila Norbert charge when it finds nothing?',
        a: 'No. Neither does nvoke. nvoke also skips the charge for risky, catch-all and unknown results.',
      },
      {
        q: 'Can nvoke find an email from a first and last name?',
        a: 'nvoke finds the addresses a company publishes and checks them. Guessing a person’s address from their name is what Norbert is for.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From Voila Norbert’s prospecting plans on the date shown, one lead per email, monthly and yearly.',
      },
    ],
  },
  'seamless-ai': {
    headline: 'nvoke vs Seamless.AI',
    intro:
      'Seamless.AI is a sales database with emails, phone numbers and intent data, sold through a demo. nvoke shows its prices and finds company emails from their websites.',
    theyWin: [
      'A large people database with phone numbers, job changes and buyer intent.',
      'Deals for whole sales teams, with unlimited users on custom plans.',
      'If your company buys through procurement and wants a sales rep, that is how Seamless.AI sells.',
    ],
    weWin: [
      `Public prices. Pick a plan from ${cheapest} and pay with a card. No demo, no call.`,
      PAY_ON_VALID,
      'Monthly billing you can cancel any month.',
      EVERY_FEATURE,
    ],
    faq: [
      {
        q: 'What does Seamless.AI cost?',
        a: 'Its pricing page does not say. It asks you to book a demo for a quote. Compare that quote with the nvoke numbers on this page.',
      },
      {
        q: 'Does nvoke have phone numbers or intent data?',
        a: 'No. Verified emails only.',
      },
      {
        q: 'Why is there no calculator on this page?',
        a: 'A calculator needs published prices. Seamless.AI has none to read.',
      },
    ],
  },
  kaspr: {
    headline: 'nvoke vs Kaspr',
    intro:
      'Kaspr is a LinkedIn extension that reveals emails and phone numbers per profile, sold per seat. nvoke builds whole lists of companies with verified emails.',
    theyWin: [
      'Phone numbers from LinkedIn profiles.',
      'Unlimited B2B emails per seat under a fair use policy. If one rep works LinkedIn profile by profile, that is good value.',
      'Lives inside LinkedIn, where many reps already spend the day.',
    ],
    weWin: [
      'No seats. One plan for everyone, priced by verified emails.',
      'Lists in bulk: a search by trade and place returns hundreds of companies, not one profile at a time.',
      'Emails come from the company’s own site, so you reach businesses with no LinkedIn presence.',
      `${free} verified emails a month free, with the API and the MCP server.`,
    ],
    faq: [
      {
        q: 'Why is there no calculator on this page?',
        a: 'Kaspr sells seats with unlimited B2B emails under a fair use policy, so a price per email does not apply. The plans are listed instead.',
      },
      {
        q: 'Does nvoke work on LinkedIn?',
        a: 'No. nvoke reads company websites.',
      },
      {
        q: 'Where do the Kaspr prices come from?',
        a: 'From Kaspr’s pricing page on the date shown, in US dollars, per user.',
      },
    ],
  },
  findymail: {
    headline: 'nvoke vs Findymail',
    intro:
      'Findymail finds and verifies emails for cold email teams, with a bounce guarantee. nvoke does the same job from company websites for much less per email.',
    theyWin: [
      'Phone numbers, intent signals and an AI lead finder on top of the emails.',
      'A written bounce rate guarantee under 5%, and its own catch-all verification.',
      'Native pushes to Instantly, Smartlead, Lemlist and CRMs.',
    ],
    weWin: [
      'Published limits. Findymail’s main plans are usage based and do not say how much usage. nvoke says exactly how many emails you get.',
      `From ${cheapest}, where Findymail starts at $99.`,
      PAY_ON_VALID,
      `A free plan that refills every month: ${free} verified emails.`,
    ],
    faq: [
      {
        q: 'Which Findymail plan did you compare?',
        a: 'The credit-based Starter plan, 5,000 credits for $99 a month, because it is the only one with a published number of emails. The usage-based plans start at $99 too.',
      },
      {
        q: 'Do both charge only for verified emails?',
        a: 'Yes. Findymail charges nothing when it finds no email. nvoke charges nothing for invalid, risky, catch-all or unknown results.',
      },
      {
        q: 'Does nvoke push to Instantly or Smartlead?',
        a: 'Through CSV, the API or a webhook. There is no native button for each tool.',
      },
    ],
  },
  prospeo: {
    headline: 'nvoke vs Prospeo',
    intro:
      'Prospeo is a people and company database with verified emails and mobile numbers. nvoke finds company emails from their websites and is cheaper per email.',
    theyWin: [
      'A free plan with 100 credits a month. That is more than nvoke’s free plan.',
      'Search people by up to 41 filters, intent topics and job changes, plus mobile numbers.',
      'A Chrome extension, CRM enrichment and HubSpot and Salesforce sync.',
    ],
    weWin: [
      'No seats. Prospeo prices per user; nvoke has one price for the whole account.',
      `Cheaper per email on every paid plan, from ${cheapest}.`,
      'Local businesses: search a trade and a city and get companies a people database may not list.',
      'The API and the MCP server on every plan, free included. Prospeo’s free plan has no API access.',
    ],
    faq: [
      {
        q: 'Is Prospeo’s free plan better?',
        a: `For volume, yes: 100 credits a month against nvoke’s ${free} verified emails. Try both on your own list.`,
      },
      {
        q: 'Does nvoke have mobile numbers?',
        a: 'No. Emails only.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From Prospeo’s monthly plans on the date shown, one credit per verified email, one user. Their yearly credit numbers were unclear on the page, so we left yearly out.',
      },
    ],
  },
  dropcontact: {
    headline: 'nvoke vs Dropcontact',
    intro:
      'Dropcontact enriches contacts you already have, inside your CRM, on EU servers. nvoke finds new companies and their emails. Both charge only on success.',
    theyWin: [
      'CRM cleanup: deduplication, merging and job change detection inside HubSpot, Pipedrive and Salesforce.',
      'You already have names and companies and want their emails. That is Dropcontact’s job.',
      'Processing on its own algorithms on EU servers, with no third-party data providers.',
    ],
    weWin: [
      'nvoke finds the companies too. Start from a trade and a place, not a list of names.',
      `Cheaper per email at every size, from ${cheapest}.`,
      `A free plan that refills: ${free} verified emails a month. Dropcontact gives 50 credits once.`,
      EVERY_FEATURE,
    ],
    faq: [
      {
        q: 'Do both charge only when an email is found?',
        a: 'Yes. Dropcontact returns the credit when it finds nothing. nvoke charges only for addresses whose check comes back valid.',
      },
      {
        q: 'Does nvoke clean my CRM?',
        a: 'No. It finds and verifies new leads. Use the API to push them where you want.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From Dropcontact’s Starter tiers on the date shown, in euros, converted at an approximate rate.',
      },
    ],
  },
  'anymail-finder': {
    headline: 'nvoke vs Anymail Finder',
    intro:
      'Anymail Finder finds a person’s or a company’s emails and charges only for verified ones. nvoke does the same from a trade and a place, for less per email.',
    theyWin: [
      'Find a named person’s email from their name and company, or a decision maker by role.',
      'Company search returns up to 20 verified emails for 1 credit.',
      'Very large monthly and yearly plans, up to 1.2 million credits a year.',
    ],
    weWin: [
      'No list needed. nvoke finds the companies first, then their verified emails.',
      `Cheaper per email at every size we checked, from ${cheapest}.`,
      `A free plan that refills every month, ${free} verified emails, where Anymail Finder has a 7 day trial.`,
      'Risky and catch-all results are free on nvoke too, not only the misses.',
    ],
    faq: [
      {
        q: 'Do both charge only for verified emails?',
        a: 'Yes, for finding. Anymail Finder charges 0.2 credits per verification of an address you bring. nvoke’s single-address verifier under /tools is free.',
      },
      {
        q: 'Is Anymail Finder cheaper for company searches?',
        a: 'Its company search can return up to 20 emails for one credit, which can beat a per-email price on big companies. For one inbox per small business, nvoke is cheaper.',
      },
      {
        q: 'How was the price calculated?',
        a: 'From Anymail Finder’s monthly and yearly plans on the date shown, in euros, one credit per email, converted at an approximate rate.',
      },
    ],
  },
};
