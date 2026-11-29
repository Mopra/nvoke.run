# Launch kit

Everything for nvoke's public launch and free listings, ready to paste. Work through it in one sitting, then follow the week plan at the end.

Checked on 2026-11-29. Directory facts come from each site's own pages where they loaded, else from search results. "Unconfirmed" means neither settled it. Subreddit rules were read from each sub's rules page the same day.

What has been submitted so far is in the submission log at the end.

## 0. Before you submit anything

Fix or decide these first. Each one is something a directory, a reviewer or a Hacker News reader will hit.

1. **`nvoke.run/vs` is a 404.** Only `/vs/hunter`, `/vs/snov` and `/vs/apollo` exist. Link those, never `/vs`, or add an index page.
2. **`/llms.txt` does not list `/tools` or the `/vs` pages.** Agents and AI directories read it. Two lines in `lib/agent-docs.ts`.
3. **The MCP server answers an anonymous `initialize` with 401.** That is correct OAuth behaviour and stays. For directories that cannot sign in, the API serves `https://api.nvoke.run/.well-known/mcp/server-card.json` (Smithery's fallback, every tool listed) and `https://api.nvoke.run/.well-known/glama.json` (Glama ownership). The official registry entry `run.nvoke/nvoke` has been live since 2026-10-17 (`apps/server/mcp/server.json`).
4. **Badge directories.** Fazier, Twelve Tools and OpenHunts (to skip its 60 week queue) want a badge on the homepage or footer. That is a site change. Say yes or skip them.
5. **Product Hunt account age.** One guide says a new account must be a week old to launch. If the owner's Product Hunt account is new, create it on day 1 and launch the week after.
6. **Small copy nits.** The home page title says "Get emails that actually work", the H1 says "Get emails that work". Pricing says "An address you paid for never counts twice"; the rule is 12 months (`docs/spec/plans.md`).

## 1. The facts every post uses

Only claim these. Each one is in the code, the spec or a measured run.

- **What it does.** You name a market ("dentists in Austin"), describe your customer in plain words (Sonar), or paste your own website and nvoke suggests the searches. It finds the companies, reads each company's own website today (up to 8 pages, robots.txt respected, user agent `nvokebot`), and asks each address's mail server if the mailbox exists. It hangs up before anything is sent.
- **Sources.** OpenStreetMap for local businesses, web search (Brave), Product Hunt and Show HN launches, a list you paste (domains, URLs, company names), and Sonar, which has Claude plan the searches and score every company for fit.
- **Where.** Web app at nvoke.run/app, nothing to install. nvoke Desktop for Windows, macOS and Linux (quick search hotkey, grab from screen, local render for sites the server cannot read). Installers are not code signed yet.
- **For code and agents.** REST API, OpenAPI 3.1, a remote MCP server at `https://api.nvoke.run/mcp`, webhooks, `/llms.txt` and `/agents.md`. An agent can sign up by itself; the human claims the account.
- **Price.** One plan, priced by verified emails a month: 50 free, 1,000 for $9, 2,500 for $19, 10,000 for $49, 25,000 for $99, 60,000 for $199. Only addresses that verify as valid count. Invalid, risky, catch-all and unknown are free. No overage, ever. Sonar emails count 3 times. Every feature on every plan.
- **Free tools, no sign-up.** Email verifier, website email extractor, SPF and DMARC checker at nvoke.run/tools.
- **What it does not do.** It never sends email. It finds and verifies, then you export a CSV or use the API. No bought lists, no guessed addresses.
- **Measured numbers.**
  - Crawl benchmark (275 real company sites, October 2026): 62% end with at least one address, 5.7 pages and 8 seconds per site (median).
  - Local search: 56% of OpenStreetMap places end with an email, up from 38% once places without a listed website are looked up.
  - Our own Sonar eval ("founders of B2B companies, agencies and small sales teams that do cold outbound in the EU and the US"): 270 verified emails in 23.6 minutes, 83% with a name and title, 68% decision makers, 3.6 US cents of search and Claude cost per 10 verified emails. Honest miss: in a blind sample of 30, we would write to 16.
- **Legal line.** Many EU countries need prior consent for marketing email, businesses included. nvoke is a research tool and says so on the home page. Site owners can block `nvokebot` in robots.txt or opt out at nvoke.run/opt-out.

Never say: AI-powered SDR, sends campaigns, unlimited, guaranteed deliverability, 100% accurate, GDPR compliant, any customer count or revenue you have not got.

## 2. Directories

Ranked by likely signups for a B2B lead finder. All free at the time of checking. Paid fast-tracks exist on several; ignore them.

| # | Where | Submit at | What it wants | Approval | Why it ranks here |
|---|---|---|---|---|---|
| 1 | Product Hunt | producthunt.com/posts/new | Name, tagline, links, description, gallery, topics, maker comment, date | You pick the day; featuring is editorial | Biggest maker and B2B launch crowd. Needs a personal account. A free plan helps featuring |
| 2 | Hacker News, Show HN | news.ycombinator.com/submit (rules: news.ycombinator.com/showhn.html) | Title starting "Show HN:", URL, text | Instant | Must be something people can try without signing up: the free tools are |
| 3 | AlternativeTo | alternativeto.net, sign in, "Suggest new application" | Name, platforms, license, descriptions, tags | Days to weeks | Then add nvoke as an alternative on the Hunter, Apollo, Snov.io, NeverBounce and ZeroBounce pages. Buyers search "X alternative" |
| 4 | G2 | sell.g2.com/create-free-profile | Product, categories, pricing, features, proof you work for the vendor | 1 to 3 business days | Where Hunter and Apollo buyers compare. Needs reviews to show on the category grid |
| 5 | Capterra, GetApp, Software Advice | digital-markets.gartner.com/capterra-vendor-signup | Product form, free "Launch" tier | A Gartner rep reviews it, time unconfirmed | One form, three buyer sites |
| 6 | SaaSHub | saashub.com/services/submit | URL, categories, competitors (without them you go last in the queue); an email on your domain raises priority | Unconfirmed | Its "X alternatives" pages rank in search |
| 7 | Official MCP Registry | registry.modelcontextprotocol.io via the `mcp-publisher` CLI | `server.json`: name, description (100 characters at most), version, a `remotes` entry | Publishes at once, no review | Remote servers allowed, no package needed. Glama and PulseMCP read from it |
| 8 | Claude Connectors Directory | claude.ai/directory (needs a paid Claude plan) | Remote MCP URL, OAuth 2.0, every tool with a title and read only or destructive hints | Not fixed; listed as community by default | Puts nvoke inside Claude. nvoke already has OAuth via Clerk and tool annotations |
| 9 | SourceForge (also Slashdot) | sourceforge.net/software/vendors | Product profile | Unconfirmed | Its comparison pages rank for lead tool searches |
| 10 | Indie Hackers products | indiehackers.com, Products, "Add yours" | Unconfirmed | Unconfirmed | Founders who do outbound. Pair with the post in section 4 |
| 11 | public-apis on GitHub | Pull request to github.com/public-apis/public-apis | One table row: name, description (100 characters), auth `apiKey`, HTTPS yes, CORS | Slow review | Huge traffic. Needs a free tier (50 a month). Describe the API, not the product |
| 12 | Peerlist Launchpad | peerlist.io/launchpad, "Launch" on a Monday | Name, tagline, URL, images | Launch window Monday UTC, voting all week | Developer crowd. Needs a verified profile |
| 13 | Uneed | uneed.best/submit-a-tool | Name, URL, details | 30 days to months in the free queue | Needs 10 upvotes on launch day to stay listed |
| 14 | DevHunt | devhunt.org | Sign in with GitHub, tool details | Queue, length not stated | Developer tools only: pitch the API and MCP |
| 15 | Startup Stash | startupstash.com/add-listing/ | URL, work email | A few weeks | Strong domain, low intent |
| 16 | SoftwareSuggest | softwaresuggest.com/vendors | Vendor form | Unconfirmed | B2B buyers |
| 17 | Smithery | smithery.ai/new, URL method | Namespace, server ID, MCP URL | Unconfirmed | See item 3 in section 0 |
| 18 | awesome-remote-mcp-servers | Pull request to github.com/jaw9c/awesome-remote-mcp-servers | Name, category, URL, auth, maintainer | Unconfirmed | Wants OAuth 2.0 and an official server. nvoke qualifies |
| 19 | mcpservers.org | mcpservers.org/submit | Name, category, short description, website, registry name, remote checkbox, email | Within 2 weeks | Low traffic, nofollow on free |
| 20 | Glama | glama.ai/mcp/connectors, "Add server", hosted endpoint | Name, short description, HTTPS URL | Comes in from the official registry within about an hour | Rejects 401 on anonymous `initialize` (section 0, item 3) |
| 21 | MCP Market | mcpmarket.com/submit | Repo URL, type "Remote MCP", optional try link | Free tier unconfirmed | Seems to want a public repo |
| 22 | Launching Next | launchingnext.com/submit/ | Name, URL, 5 to 8 word headline, description, 5 to 10 tags, funding, ad spend, contact | Reviewed daily, no promise | Low |
| 23 | Crunchbase | crunchbase.com, "Create profile" | Logo, founded, website, socials, descriptions, HQ, 3 to 5 industries | Unconfirmed | Credibility, few signups |
| 24 | F6S | f6s.com | Company profile | Unconfirmed | Investor crowd |
| 25 | TinyLaunch | tinylaunch.com | Unconfirmed | Standard queue | Backlink only for top 3 |
| 26 | Fazier | fazier.com/submit | Needs a homepage badge | Within 30 days | Decide in section 0, item 4 |
| 27 | Twelve Tools | twelve.tools/submit-your-tool | URL, screenshot, homepage badge | Unconfirmed | Decide in section 0, item 4 |
| 28 | OpenHunts | openhunts.com/projects/submit | Unconfirmed | About 60 weeks, or a badge | Decide in section 0, item 4 |
| 29 | Startupbase | startupbase.io/submit | Login, form | Unconfirmed since its rebuild | Low |
| 30 | mcp.so | Comment on github.com/chatmcp/mcp-directory/issues/1 | Server link | Unconfirmed | The site form shows only a paid option; the issue route is free |
| 31 | Cline MCP Marketplace | Issue on github.com/cline/mcp-marketplace | Repo URL, 400x400 logo, reason | A couple of days | Built for repos; a remote only server may be refused |
| 32 | Cursor Directory | cursor.directory, "Submit" | Unconfirmed | Unconfirmed | Lists plugins and MCPs |
| 33 | Lachief.io | Tally form on the site | Unconfirmed | Up to 7 days | Free tools directory, for the three tools |

Dropped, so nobody wastes time:

- **BetaList**: no free submission (its own FAQ).
- **There's An AI For That, Futurepedia, Toolify, TopAI.tools**: paid only.
- **Microlaunch**: no free route found.
- **PulseMCP**: submissions paused; it will read the official registry.
- **OpenAlternative**: open source only.
- **awesome-mcp-servers (punkpeye)**: servers you run from a public repo only.
- **Toolfolio**: hand picked, paid.
- **Sales and cold email tool lists** (Salesforge, Mystrika, ColdIQ): editor picked, no submit form.
- **r/InternetIsBeautiful**: bans business tools and sign-up walls.

## 3. The copy

One master set. Per-site changes follow it.

**Name:** nvoke

**Tagline** (37 characters):

> Find companies. Get emails that work.

Alternates, all under 60:

> Lead finder that only charges for verified emails
> Company emails, read from their own site, verified
> Find buyers. Verify every email. Pay for valid ones.

**Short description** (under 160):

> nvoke finds companies in any market, reads their own websites for emails and asks each mail server if the address exists. 50 verified emails a month free.

**Long description:**

> nvoke is a lead finder. Name a market ("dentists in Austin"), describe your customer in plain words, or paste your own website and let nvoke suggest who to look for.
>
> It finds the companies (OpenStreetMap, web search, Product Hunt and Show HN launches, or a list you paste), reads each company's own website today, and asks each address's mail server if the mailbox exists. It hangs up before anything is sent. No bought lists. No guessed addresses.
>
> You pay for verified emails only. Invalid, risky, catch-all and unknown results are free. 50 a month free, then $9 for 1,000 up to $199 for 60,000. No overage, no seats, every feature on every plan.
>
> Use it in the browser, in nvoke Desktop for Windows, macOS and Linux, or from code: a REST API, webhooks and a remote MCP server, so Claude, Cursor or your own agent can run searches. An agent can even sign up by itself.
>
> nvoke finds and verifies. It does not send email. Export a CSV or pull leads over the API into the tools you already use.
>
> Free tools, no sign-up: email verifier, website email extractor, SPF and DMARC checker at nvoke.run/tools.

**URL:** https://nvoke.run

**Pricing model:** Freemium. Free plan: 50 verified emails a month. Paid: $9 to $199 a month.

**Platforms:** Web, Windows, macOS, Linux. API. MCP.

**Category:** Lead generation. Second choice: Email verification. Third: Sales prospecting.

**Tags:** lead generation, email finder, email verification, B2B leads, prospecting, lead list, sales intelligence, API, MCP, Hunter alternative, Apollo alternative.

**Competitors to name** (SaaSHub, AlternativeTo, G2): Hunter, Apollo, Snov.io, NeverBounce, ZeroBounce, Skrapp, Voila Norbert.

**Logo:** `apps/site/app/icon.svg`, or `apple-icon.png` where a PNG is required.

**Founded:** 2026. **HQ:** fill in. **Contact:** hello@nvoke.run.

### Per-site changes

- **AlternativeTo.** License "Freemium, proprietary". After approval, open the Hunter, Apollo, Snov.io, NeverBounce and ZeroBounce pages and "Suggest alternative" on each. For NeverBounce and ZeroBounce the honest line is: "nvoke verifies addresses too, but it also finds them. Use the free verifier for single checks."
- **G2 and Capterra.** Categories: Lead Generation, Email Verification, Sales Intelligence. Pricing: per month, starting at $9, free plan yes. They ask for features: lead finding, email verification, data export (CSV), API, integrations (webhooks, MCP).
- **SaaSHub.** Add the competitor list above. Sign up with an @nvoke.run address.
- **Official MCP Registry.** Run `mcp-publisher init`, then fill:
  - name: `run.nvoke/nvoke` (needs a DNS TXT record on nvoke.run) or `io.github.Mopra/nvoke` (GitHub login)
  - description (92 characters): `Find companies, read their websites for emails and verify each address with its mail server.`
  - remotes: type `streamable-http`, url `https://api.nvoke.run/mcp`
  - version: the API's current version
  - Then `mcp-publisher login` and `mcp-publisher publish`.
- **Smithery, Glama, mcpservers.org, MCP Market, awesome-remote-mcp-servers.** Lead with the tools: "MCP server for lead finding. Tools: start_search, wait_for_search, get_leads, export_csv, draft_openers and more. Auth: API key or OAuth (Clerk). Free plan: 50 verified emails a month." Category: Sales or Marketing, else Search.
- **Claude Connectors Directory.** Name "nvoke", URL `https://api.nvoke.run/mcp`, auth OAuth. Run every tool in MCP Inspector first.
- **public-apis.** Section "Email". Row: `nvoke`, description (95 characters): `Find company emails from their own websites and verify each one with its mail server. Free tier`, auth `apiKey`, HTTPS `Yes`, CORS `Unknown` (check before the pull request), link `https://nvoke.run/docs/api`.
- **DevHunt and Peerlist.** Tagline: "Leads over REST and MCP. Your agent can sign up alone." (54 characters.) Lead with the API, `/agents.md` and the MCP server.
- **Launching Next.** Headline (6 words): "Find companies and verify their emails".
- **Crunchbase.** Industries: Lead Generation, Sales Automation, Email, Software, Developer APIs. Short description is the short description above.
- **Free tool directories (Lachief).** List the tools, not the product: "Free email verifier, website email extractor and SPF and DMARC checker. No sign-up. Nothing gets sent." Link nvoke.run/tools.

## 4. Launch posts

Every post opens with something the reader can use or a number they have not seen. The product comes second.

### Show HN

**Title** (74 characters):

> Show HN: nvoke, find companies and check their emails with the mail server

Link: `https://nvoke.run/tools/email-verifier`. HN wants something people can try without signing up; the verifier is that, and every tool links to the product. Post as a link, then put the text below as the first comment within a minute.

**First comment:**

> Hi HN. I built nvoke because every email finder I tried sold me a stale database and charged me for addresses that bounced.
>
> nvoke does it live instead. You give it a market ("dentists in Austin"), a list of domains, or your own website. It finds the companies (OpenStreetMap, Brave search, Show HN and Product Hunt launches, or your list), reads each company's own site today (up to 8 pages, robots.txt on every hop, one request a second per host), and then opens an SMTP session with each address's mail server and asks if the mailbox exists. It hangs up before DATA, so nothing is sent. A made up address on the same domain catches servers that say yes to everything.
>
> Things you can try without an account:
>
> - Email verifier: https://nvoke.run/tools/email-verifier
> - Website email extractor: https://nvoke.run/tools/website-email-extractor
> - SPF and DMARC checker: https://nvoke.run/tools/spf-dmarc-checker
>
> Numbers from our own benchmark of 275 real company sites: 62% end with at least one address, at a median of 8 seconds and 5.7 pages per site. For local businesses, about half the places on OpenStreetMap list no website; looking those up by name took us from 38% to 56% of places ending with an email.
>
> You only pay for addresses that come back valid. Invalid, risky, catch-all and unknown are free. 50 a month free, $9 for 1,000, $199 for 60,000. No overage.
>
> Stack: Electron desktop app, Next.js web app, Fastify API and a Postgres job queue on one VPS. Plain Node and systemd, no Docker. The slow part is not the crawl, it is port 25: our host throttles outbound SMTP over IPv4, so a big search takes minutes. IPv6 mail servers are much faster.
>
> There is a REST API and a remote MCP server, and an agent can create its own account and hand it to you to claim.
>
> Two things before you ask. First, the "launches" source reads Show HN, so yes, this post's site could end up in a search. Block `nvokebot` in robots.txt or opt out at https://nvoke.run/opt-out and it takes effect at once. Second, nvoke never sends email, and in much of the EU marketing email needs consent, businesses included. It is a research tool, not a permission slip.
>
> I would love to hear where the verifier gets it wrong.

**Ready answers for the thread:**

- *"This is a spam tool."* It finds published business addresses and checks them. It sends nothing. The FAQ tells EU users to check consent rules first. Robots.txt and opt-out are honoured.
- *"SMTP verification is unreliable."* Yes, for catch-all and greylisting servers. That is why those come back as "accepts everything" or "could not confirm" and are free, not counted as valid.
- *"Why not just use Hunter?"* Hunter charges per search; nvoke charges only for valid addresses. The math is at nvoke.run/vs/hunter.
- *"Do you store my checks?"* Mailbox check results stay 30 days in the check cache (see /privacy).

**Timing:** a weekday, 08:00 to 10:00 US Eastern. Do not ask anyone to upvote. Do not post from a fresh account if avoidable.

### Product Hunt

**Name:** nvoke

**Tagline** (37 characters): Find companies. Get emails that work.

**Description** (under 260):

> Name a market, describe your buyer or paste your own site. nvoke finds the companies, reads their websites today and asks each mail server if the address exists. You pay for valid emails only. 50 a month free. Web, desktop, API and MCP.

**Topics:** Sales, SaaS, Developer Tools, Email.

**Links:** https://nvoke.run, https://nvoke.run/download, https://nvoke.run/tools.

**Maker's first comment:**

> Hey Product Hunt. I'm the maker of nvoke.
>
> Every email finder I tried had the same problem: a database from last year, and a bill for every address, including the ones that bounce.
>
> nvoke works live. Tell it who you sell to ("dentists in Austin", or "founders of B2B companies that do outbound in the US"), or paste your own website and it suggests the searches. It finds the companies, reads each company's own website today, and asks each mail server if the mailbox exists. Nothing is ever sent.
>
> What I think is different:
>
> - **You pay for valid emails only.** Invalid, risky, catch-all and unknown cost nothing. No overage.
> - **One plan.** 50 a month free, $9 for 1,000, up to $199 for 60,000. Every feature on every plan.
> - **Agents are first class.** REST API, webhooks and an MCP server. Claude or Cursor can run a search for you.
>
> On our own test search for nvoke's customers, Sonar found 270 verified emails in 24 minutes, 83% with a name and a title.
>
> Free tools, no sign-up: an email verifier, a website email extractor and an SPF and DMARC checker at nvoke.run/tools.
>
> nvoke does not send email. Find, verify, export. Tell me what breaks.

**Gallery** (1270x760, in this order):

1. The 75 second demo video (`docs/marketing/demo-video.md`), with the hero loop as the thumbnail.
2. New search, "Start from your website": a profile and suggested searches.
3. A search running: companies counting up, the live progress line.
4. Results filtered to valid, with verification badges and sources.
5. The free verifier's dot matrix result ("DELIVERABLE").
6. Pricing ladder: one slider, 50 free to 60,000.
7. Claude calling the nvoke MCP server and getting leads back.
8. nvoke Desktop quick search over another app (Ctrl+Shift+Space).

Use real searches only, never a Danish target, and blur personal addresses (rules in `docs/marketing/demo-video.md`).

**Gallery** (built 2026-11-29, upload in this order from `docs/marketing/producthunt/`):

1. `01-hero.png`: "Find companies. Get emails that work." and the Sonar eval figures.
2. `02-website.png`: start from your website, the profile and suggested searches (desktop).
3. `03-search-running.png`: a Sonar search for MSPs running, 248 companies, 563 emails.
4. `04-verified-results.png`: verified people, names and personal local parts blurred.
5. `05-verifier.png`: the free email verifier on hello@nvoke.run (a catch-all result, ACCEPTS EVERYTHING; retake on an address that reads DELIVERABLE if you want one).
6. `06-pricing.png`: the price ladder, 50 free to 60,000.
7. `07-api-mcp.png`: the MCP server, its tools, REST, OpenAPI, webhooks.
8. `08-desktop-quick-search.png`: desktop quick search on Ctrl+Shift+Space.

Thumbnail: `thumbnail.png` (240x240). Source: `gallery.html` and `src/`; rerender with `render.cjs` (usage at its top). If the demo video goes in, it goes first.

**Timing:** 00:01 Pacific on a Tuesday to Thursday. Reply to every comment that day.

### Indie Hackers

**Title:** I stopped paying for emails that bounce, so I built a lead finder that only charges for valid ones

> Every email finder I paid for had two problems. The data was old, and I paid for every address, including the ones that bounced.
>
> So I built nvoke. It does the whole thing live: find companies, read their own websites today, ask each mail server if the mailbox exists. You pay only for addresses that come back valid.
>
> **What I measured.** On 275 real company sites, 62% end with at least one address. Median 8 seconds a site. For local businesses about half the places on OpenStreetMap list no website, and looking them up by name moved us from 38% to 56% of places with an email.
>
> On our own customer search (founders, agencies and small sales teams doing outbound), the plain words search found 270 verified emails in 23.6 minutes, 83% with a name and title, 68% decision makers. The search and AI cost came to about 3.6 cents per 10 verified emails. The honest miss: in a blind sample of 30, I would actually write to 16. That is the next thing I am fixing.
>
> **Pricing.** One plan. 50 verified emails a month free, then $9 for 1,000 up to $199 for 60,000. Invalid, risky, catch-all and unknown are free. No seats, no overage, no feature grid.
>
> **Stack.** Electron desktop, Next.js on Vercel, Fastify and a Postgres job queue on one VPS. No Docker. The real bottleneck turned out to be port 25: the host throttles outbound SMTP over IPv4, IPv6 is fine.
>
> **Distribution bet.** Three free tools with no sign-up (email verifier, website email extractor, SPF and DMARC checker), honest comparison pages with a price calculator, and an MCP server so agents can use it.
>
> nvoke finds and verifies. It does not send email.
>
> Try it: https://nvoke.run. What would you want from a lead finder that the big ones get wrong?

Post in the Indie Hackers main feed with the product linked, after the product page is live.

### Reddit

Rules checked on 2026-11-29. Disclose that you made it in the first line of every post. Comment in each sub before you post. Never post the same text twice.

**Do not post nvoke in:**

- **r/SaaS.** Rule 11 bans promotion of SaaS for "promotional outreach, lead/opportunity detection". nvoke is exactly that.
- **r/sales.** No self promotion, no recommending your own product, 10 karma in the sub to post.
- **r/leadgeneration.** Zero tolerance for self promotion, permanent ban.
- **r/ColdEmailing.** No SaaS promotion. r/coldemail is banned by Reddit.
- **r/Emailmarketing.** No cold email topics at all.
- **r/startups.** Only in the stickied monthly "Share Your Startup" thread, as a comment.

None of the subs below has a fixed promotion day.

#### r/SideProject

Rules: no rules list; the sidebar asks for the title format "[Project name] - [Short description]" (use a colon). 920k members. Link post or text post both fine.

**Title:** nvoke: find companies and check their emails with the mail server (free email verifier inside)

> I made this. Free tools first, no sign-up:
>
> - Email verifier, asks the mail server and hangs up before sending: https://nvoke.run/tools/email-verifier
> - Website email extractor: https://nvoke.run/tools/website-email-extractor
> - SPF and DMARC checker: https://nvoke.run/tools/spf-dmarc-checker
>
> The product behind them: you give nvoke a market ("dentists in Austin") or your own website, it finds the companies, reads their own sites today and verifies every address. You pay for valid emails only, 50 a month free.
>
> One thing I learned building it: about half of local businesses on OpenStreetMap list no website. Looking them up by name moved the share of places that end with an email from 38% to 56%.
>
> Web app, Windows, macOS and Linux, plus an API and MCP server. Roast it.

#### r/microsaas

Rules: you may share your product if it adds value, and you must include the backstory, tech stack, revenue (if comfortable) or a specific lesson. No black hat, no "spamming scraped emails" talk, no "DM me".

**Title:** Built a lead finder that charges only for emails that verify. Stack, numbers and the port 25 problem

> I made nvoke. Backstory: every email finder I paid for sold me last year's data and billed me for bounces.
>
> **What it does.** Market or website in, companies found, their sites read today, every address checked with its mail server. Pay per valid email: 50 free, $9 for 1,000, up to $199 for 60,000.
>
> **Stack.** Electron (electron-vite), Next.js on Vercel, Fastify API plus a Postgres job queue (find, crawl, verify) on one VPS with systemd. pnpm monorepo, zod schemas shared by every client. No Docker.
>
> **Lesson.** The bottleneck was never the crawl. It was port 25. My VPS host throttles outbound SMTP over IPv4 after a short burst, so verification is paced at a few sessions a minute. IPv6 mail servers are not throttled. Microsoft 365 and most shared hosting have no IPv6 MX, so they queue.
>
> **Numbers.** 275 site benchmark: 62% end with an email, median 8 seconds a site.
>
> **Revenue:** [fill in, the sub asks for it].
>
> Free verifier, no sign-up: https://nvoke.run/tools/email-verifier

#### r/indiehackers

Rules: one self promotion post per user, with the "Self Promotion" flair, for feedback and critique. MRR claims need proof.

**Title:** Feedback wanted: lead finder priced only on emails that verify

> I made nvoke and I'm using my one self promotion post here.
>
> It finds companies for a market, reads their websites today and asks each mail server if the address exists. Only valid addresses count against your plan. 50 a month free, $9 for 1,000.
>
> Questions I want honest answers to:
>
> 1. Is "pay only for valid emails" clear on the pricing page, or does it read like every other credit model?
> 2. Would you start from "paste your website and we suggest who to look for", or from a market you name?
> 3. Is a desktop app a plus or noise for you?
>
> https://nvoke.run. Free tools with no sign-up at https://nvoke.run/tools.

#### r/EntrepreneurRideAlong (backup)

Rules: be respectful, follow Reddit's rules, good intent. Use the Indie Hackers post, shortened, as a build story. Open with "I made this".

## 5. One week order of operations

Day 1 is the first Monday you start. Launches never share a day. Slow queues go in on day 1 so they land during the week.

| Day | Do | Why that day |
|---|---|---|
| **Before day 1** | Section 0. Create the Product Hunt, Peerlist, Indie Hackers, AlternativeTo and Reddit accounts if missing, and comment a few times on Reddit and HN. | Fresh accounts get filtered. Product Hunt may want a week old account. |
| **1 Mon** | Peerlist Launchpad (Monday only). Slow queues: AlternativeTo, G2, Capterra, SaaSHub, SourceForge, SoftwareSuggest, Startup Stash, Uneed, Launching Next, Crunchbase, F6S, Startupbase. Publish to the official MCP Registry. Schedule Product Hunt for Thursday. | Reviews take days to weeks; start the clocks. Peerlist only launches on Mondays. |
| **2 Tue** | **Show HN**, 08:00 to 10:00 Eastern. Stay in the thread all day. Nothing else. | HN is the biggest single spike; give it a clear day and full attention. |
| **3 Wed** | MCP day: Claude Connectors Directory, Smithery, Glama (check it arrived from the registry), mcpservers.org, MCP Market, awesome-remote-mcp-servers pull request, mcp.so issue, Cline issue, Cursor Directory. Also DevHunt and the public-apis pull request. | All developer facing, none of them a launch day. |
| **4 Thu** | **Product Hunt**, 00:01 Pacific. Reply to every comment. Share the link once on your own X and LinkedIn. | Away from HN. Thursday has fewer big launches than Tuesday. |
| **5 Fri** | Indie Hackers product page, then the Indie Hackers post. Add nvoke as an alternative on the five competitor pages in AlternativeTo if approved. | IH reads well on Fridays; the PH spike is over. |
| **6 Sat** | r/SideProject. Comment in the r/startups "Share Your Startup" thread. | Weekend traffic is high on r/SideProject. |
| **7 Sun** | r/microsaas. r/indiehackers (Self Promotion flair). Lachief and the badge directories, if you said yes to badges. TinyLaunch. | Spreads the Reddit posts over two days so they do not look like a blast. |

After the week: answer every G2, Capterra and AlternativeTo approval mail the day it arrives, ask the first 10 paying users for a G2 review (G2 needs about 10 to show you on its grid), and r/EntrepreneurRideAlong the week after.

## Submission log

Done on Sunday 2026-11-29 by an agent in the owner's browser profile, one site at a time, in the order of section 5, day 1. Nothing was paid, no fast track was picked and no newsletter was opted into. Copy is the master set in section 3. Contact address used: hello@nvoke.run. Vendor name, where a form asked: Pradsgaard Labs. Screenshots of nvoke.run and nvoke.run/tools are in the agent's scratchpad; where a site took an image by URL it got `https://nvoke.run/apple-icon.png`, `https://nvoke.run/icon.svg` or `https://nvoke.run/opengraph-image`. In the first pass the browser tools could not upload a local file. A second pass the same day got files in by building them in the page (fetched from nvoke.run, or relayed from a local server through a popup) and handing them to the file input.

| Site | Status | Date | What the owner must do |
|---|---|---|---|
| AlternativeTo | Submitted, normal queue, screenshots added | 2026-11-29 | Nothing now. Signed in with GitHub (the Google login is not linked to the account). Listed as freemium, $9 to $199 a month, Windows, Mac, Linux, Online, SaaS, by Pradsgaard Labs. Hunter, Apollo.io, Snov.io, NeverBounce and ZeroBounce were suggested as alternatives in the same flow. Queue is long; the $15 priority review was declined. Second pass: the home page and /tools screenshots were added next to the OG image, with captions. After approval, do the per-site step in section 3 on the competitor pages if the links did not stick. |
| SaaSHub | Skipped | 2026-11-29 | The submit page asks AI agents to have the human submit. Submit at saashub.com/services/submit yourself, signed up with an @nvoke.run address, and list the competitors from section 3. |
| G2 | Live, vendor account active | 2026-11-29 | Profile at g2.com/products/nvoke. The activation mail did reach hello@nvoke.run (Zoho). Vendor account created on hello@nvoke.run and joined to the nvoke organization in my.G2 (free plan). Shared listing fields done (hosted deployment set). Third pass: no re-send was needed, the vendor session in my.G2 was already active. Four screenshots added to the G2 profile from `docs/marketing/producthunt/` (02 website, 03 search running, 04 verified results, 06 pricing), with titles and captions; profile completeness went from 30% to 40%. Left for you: LinkedIn page and HQ in my.G2, and 5 reviews to reach the Grid. Banner, video, CTA and integrations are paid (Starter). |
| Capterra, GetApp, Software Advice | Filled, waiting on a video | 2026-11-29 | Activated from my.G2 (same account as G2). Each has its own descriptions (Capterra: long, short, target market, AI capabilities; GetApp: long, short, benefits, tagline; Software Advice: long) and 5 app screenshots from `apps/desktop/screenshots`. All three are one item short of Publish: **a YouTube, Vimeo, Vidyard or Wistia video link** is required. Upload a demo (for example `apps/video/out/teaser-world.mp4`) to YouTube, paste the link under Videos for each marketplace in my.G2, then press Publish on each. Third pass: no Gartner Digital Markets signup is waiting on a hello@ confirmation (no mail from Gartner, Capterra, GetApp or Software Advice in Zoho, spam and trash included); all three show complete in my.G2 and are managed from there. |
| SourceForge | Live, claim submitted | 2026-11-29 | SourceForge created the page (sourceforge.net/software/product/nvoke) plus Slashdot and Top Business Software pages. Account `nvoke-run` on hello@nvoke.run created and verified; claim request sent (no phone given) and Logan Abbott answered from hello@. Once the claim is approved, edit the page from that account: screenshots, pricing, features. Third pass: the "Confirm your SourceForge account" and claim mails are in Zoho and already acted on; no resend needed. |
| SoftwareSuggest | Skipped | 2026-11-29 | The free listing form requires a phone number. Fill it at softwaresuggest.com/vendors ("Create a Free Listing"). |
| Startup Stash | Skipped | 2026-11-29 | No free route any more: plans are $299 and $599, the cheapest path is a $9 editor review. Drop it from the list unless you want to pay. |
| Uneed | Draft saved, not scheduled | 2026-11-29 | The free line allows one product at a time and Horadric already holds it (launches 2027-03-03). nvoke is saved with section 3 copy at uneed.best/edit/waiting-line/82261. Schedule it on the free line after Horadric launches, or pay to skip. |
| Launching Next | Submitted, free queue | 2026-11-29 | Queue confirmation arrived at hello@ (2 to 4 months, $99 fast track declined). Nothing to answer; the publish mail will land in Zoho. Third pass: the mail has no verify link, so there is nothing to confirm. |
| Crunchbase | Live | 2026-11-29 | Registered with Google, then created crunchbase.com/organization/nvoke: logo, short description, full description (section 3), founded 2026, 1 to 10 employees, for-profit, nvoke.run, hello@nvoke.run, industries Lead Generation, Sales Automation, Email, Software, Developer APIs. Headquarters left empty (section 3 says fill in). Add it, a founder and a LinkedIn page when you have them. |
| F6S | Live | 2026-11-29 | Account confirmed with the code from Gmail. Company page at f6s.com/nvoke: logo, tagline, long description, what is different, markets (Lead Generation, Sales Intelligence, Sales Prospecting, Email Verification API, Marketing and Sales, Software), founded 2026, Desktop and API, two screenshots. The form has no contact email or vendor field. Location, stage and fundraising were left empty: add them yourself if you want. |
| Startupbase | In the standard free queue, pending review | 2026-11-29 | Upvoted Pritset, Teams Chat Exporter and Free Bracket Generator, and left one question on Pritset (repeating table rows and headers in Word templates). Then joined the standard queue (10+ weeks); no paid plan, no badge. Listing at startupbase.io/products/nvoke. Its logo shows a black "n" placeholder, not the nvoke icon, and the draft can no longer be edited; ask atta@startupbase.io to swap it if it matters. |
| Mail check | Done | 2026-11-29 | hello@nvoke.run is a Zoho alias on the owner mailbox (read at mail.zoho.eu). All directory mail from the first pass arrived there; nothing was lost. Logins created on hello@ (G2, SourceForge) have their generated passwords in `~/.nvoke/directory-accounts.txt` on the owner machine; a password reset to hello@ also works. Third pass (after the 12:15 routing fix): searched Zoho, spam and trash included, for G2, Capterra, Gartner, SourceForge and Launching Next. G2 and SourceForge mails sit in the Notification folder, not the Inbox. No open verify link was left. |
