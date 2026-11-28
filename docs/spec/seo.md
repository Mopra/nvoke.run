# Organic search

How nvoke.run earns traffic from Google and AI assistants, and the rules that
keep it from being punished for it. Modelled on exit1.dev, where free tools
and data pages bring most clicks and the blog brings almost none
(exit1 `scripts/seo/output/seo-2026-10-18.md`: top tool 186 clicks in 28
days, top blog post 6).

## Page families

| Family | Route | Source | Spec |
| --- | --- | --- | --- |
| Free tools | `/tools/*` | `/v1/tools/*` | `free-tools.md` |
| Email format per company | `/email-format/[domain]` | public SEO route | `email-format-pages.md` |
| Lead lists per trade and city | `/leads/[trade]/[city]` | public SEO route | `lead-list-pages.md` |
| Comparisons | `/vs/[slug]`, `/alternatives/[slug]` | `lib/vs.ts` | `website.md` |

## Rules that keep us safe

Google's spam policies name "scaled content abuse": many pages made mainly to
rank, with little value of their own. Templates are allowed; empty templates
are not. AI assistants quote what ranks and what their own bots can read. So:

1. **Every page answers its search by itself.** The email format page states
   the format; the lead list page shows the counts and real businesses. A
   page that only funnels to sign up is a doorway page and is not built.
2. **Real data or no page.** A data page exists only above its threshold
   (see each family's spec). Below it the route answers 404, never a thin
   page, and the sitemap leaves it out.
3. **No generated filler.** Copy is short, factual template text. What
   differs between pages is the data, not reworded paragraphs. No LLM text on
   these pages.
4. **Grow slowly.** The sitemap lists each data family best data first and
   capped (`sitemap.ts`), so Google sees a few hundred good pages before
   thousands. Raise the caps as Search Console shows them indexed.
5. **No personal data.** Never an address, a person's name or a phone number
   on a data page or in its JSON-LD. Role addresses (info@) and business
   names only. Opted-out domains 404. Every data page links to `/opt-out`.
6. **Customers stay private.** Lead list pages aggregate across searches and
   never show who searched or when.
7. **Honest comparisons.** Competitor facts from their own pages with a
   checked date, and a plain "where they win" section.
8. **Attribution.** Lead list pages say "Business data © OpenStreetMap
   contributors" (ODbL).

## For AI assistants

- `robots.ts` allows every crawler and names the AI bots (GPTBot,
  OAI-SearchBot, ClaudeBot, Claude-SearchBot, PerplexityBot and others)
  outright.
- `/llms.txt` and `/agents.md` list the tools and page families.
- JSON-LD: Organization, WebSite and SoftwareApplication on the home page;
  FAQPage and WebApplication on tools; FAQPage on data and comparison pages.
- exit1's test (`docs/ai-recommendation-test-2026-11.md` there) found no model
  knows a small product from memory: answers come from live search and from
  "best X tools" list articles. Getting into those lists is outreach work
  (`docs/marketing/launch-kit.md`), not site work.

## Measuring

Search Console for nvoke.run, sitemap submitted. GA4 `G-8FL734DSSX`. Check
indexed share per family monthly; a family below about 50% indexed has pages
Google finds thin: raise its threshold rather than add pages.
