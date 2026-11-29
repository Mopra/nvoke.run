# Lead list pages

`nvoke.run/leads/[trade]/[city]` answers searches like "dentists in Chicago
email list" with real counts. Rules shared with the other data pages are in
[Organic search](seo.md).

## Data

- Source: `companies` with `source = 'osm'` (OpenStreetMap, from `local`
  and `icp` searches), across every search, distinct by domain. A domain
  counts once, in the first trade and city it lands in.
- Trade: the OSM tag in `companies.category` (`amenity=dentist`) mapped by
  the fixed list in `apps/server/src/seo/trades.ts`; for a `local` search
  without a known tag, the search's niche. An `icp` search's own words are
  never read.
- City: the last part of the OSM address (`60613 Chicago`) matched to the
  fixed list in `apps/server/src/seo/cities.ts`, the postcode checked against
  the city's pattern where it has one (Portland, Oregon, not Maine); for a
  `local` search, else the location it asked for.
- Counts: businesses with a website; with at least one email found on their
  own site (`emails`, any kind); with a `valid` one. Mail providers come from
  `email_checks.mx_host` (kept 30 days), shown only when 5 or more businesses
  have one.
- Excluded: domains on the suppression list (domain hashes). Erasure already
  deletes the companies.
- Sample: up to 10 businesses, name and domain only, sorted by name. A name
  shows only when it reads as a business (a word of its trade or a business
  word, no honorific or credential such as Dr or DDS), so a practice named
  after a person counts but is not shown.

Never on a page or in the API: an email address, a person's name, a phone
number, who searched, when, or anything per search.

## Threshold

A trade and city pair has a page with at least 10 distinct businesses
(`MIN_BUSINESSES`) of which at least 3 publish an email (`MIN_WITH_EMAIL`).
Below that the API and the page answer 404. Trade hubs list only qualifying
cities and 404 with none.

## API

Public, no sign-in, 600 requests an hour per IP, `cache-control: public,
max-age=3600`. The server builds the whole index in one query and keeps it in
memory for an hour (`apps/server/src/seo/lists.ts`).

- `GET /v1/lead-lists`: every qualifying pair, best data first (most with
  email, then most businesses). Feeds the hubs and the sitemap.
- `GET /v1/lead-lists/:trade/:city`: the counts, sample, providers, the same
  trade in other cities (same country first) and other trades in the city.

## Site

- `/leads`: every qualifying list grouped by trade.
- `/leads/[trade]`: the trade's cities, by country.
- `/leads/[trade]/[city]`: the counts on the display, the call to action
  "Get the full list with verified emails" (`/sign-up?trade=&city=`, which
  opens the local search in `/app` prefilled, per `docs/web-app.md`), the sample, providers,
  related lists, a data-driven FAQ, the OSM attribution and the opt-out link.
  JSON-LD: WebPage with breadcrumbs, ItemList of the sample, FAQPage.
- ISR: revalidate a day, `dynamicParams`, nothing built ahead. While the site
  builds, an unreachable API gives empty hubs and 404 pages. At run time it
  throws, so Next keeps the last good page instead of replacing it with a 404.
- Code: `apps/site/lib/lead-lists.ts` (fetch and copy templates),
  `apps/site/components/site/lead-lists/`, `apps/site/app/leads/`.
