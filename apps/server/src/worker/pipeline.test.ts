import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { CreateSearchRequest, SearchStatus } from '@nvoke/shared';
import { storeItems } from '../feed/collect.js';
import { createDrop, dropAdapter, runDueDrops } from '../feed/drops.js';
import { RateLimiter, sleep } from '../leads/limits.js';
import { ensureAccount } from '../leads/quota.js';
import { createSearch, exportRows, getSearch, listCompanies } from '../leads/repo.js';
import { RobotsCache } from '../leads/robots.js';
import { domainsAdapter } from '../leads/sources/domains.js';
import type { AdapterRegistry } from '../leads/sources/index.js';
import { BRAVE_ENDPOINT, braveClient } from '../leads/sources/web.js';
import { PermanentError, SourceUnavailableError, type FoundCompany, type SourceAdapter } from '../leads/sources/types.js';
import type { Ai } from '../ai/client.js';
import type { Alert } from '../alerts.js';
import { addressHash, domainHash, suppress } from '../leads/suppression.js';
import type { Verifier } from '../leads/verify/index.js';
import { createTestDb, type TestDb } from '../testing/db.js';
import { fakeFetch, silentLog } from '../testing/fakes.js';
import { settleCompanyLead } from './people-job.js';
import {
  CAPACITY_DEADLINE_MS,
  CAPACITY_MAX_DELAY_MS,
  capacityDelayMs,
  CHECK_DEFER_MS,
  GREYLIST_DELAY_MS,
  GREYLIST_RETRIES,
  MAX_CHECK_DEFERS,
  MAX_CHECK_WAIT_MS,
  maybeFinishSearch,
  onFitGaveUp,
  runFit,
  runVerify,
  sourcePeople,
  type PipelineDeps,
} from './pipeline.js';
import { queuedChecks, type Job } from './queue.js';
import { Runner } from './runner.js';

let db: TestDb;

beforeAll(async () => {
  db = await createTestDb();
  // These tests run the pipeline with role inbox checks switched on (the stub calls info@ valid);
  // the check policy, inboxes off included, has its own tests below and in leads/check-policy.test.ts.
  await db.sql`alter table searches alter column check_inboxes set default true`;
});
afterAll(async () => {
  await db.drop();
});
beforeEach(async () => {
  await db.sql`truncate accounts, jobs, email_checks, suppressions, domains, source_pauses cascade`;
});

function adapterOf(companies: FoundCompany[] | (() => AsyncIterable<FoundCompany>)): SourceAdapter<unknown> {
  return {
    kind: 'local',
    find: () =>
      typeof companies === 'function'
        ? companies()
        : (async function* () {
            for (const c of companies) yield c;
          })(),
  };
}

const sites = fakeFetch({
  'https://alpha.dk/': { body: '<a href="/kontakt">Kontakt</a><p>info@alpha.dk</p>' },
  'https://alpha.dk/kontakt': { body: '<p>Ole: ole@alpha.dk. Bureau: web@agency.dk</p>' },
  'https://beta.dk/': { body: '<p>Write to info@beta.dk or mette@beta.dk</p>' },
  'https://nomail.dk/': { body: '<p>No addresses here</p>' },
  'https://blocked.dk/robots.txt': { body: 'User-agent: *\nDisallow: /' },
  'https://blocked.dk/': { body: '<p>info@blocked.dk</p>' },
  'https://optedout.dk/': { body: '<p>info@optedout.dk</p>' },
  'https://freemail.dk/': { body: '<p>Skriv til info@gmail.com</p>' },
  'https://agencyonly.dk/': { body: '<p>Site by hello@webagency.dk</p>' },
  'https://people.dk/': { body: '<a href="/team">Team</a><p>info@people.dk</p>' },
  'https://staff.dk/': { body: '<a href="/team">Team</a>' },
  // Sofie is read by the rules; the founder's story in prose is what Claude is asked about.
  'https://staff.dk/team': { body: '<div><h3>Sofie Lund</h3><p>Designer</p><a href="mailto:sofie@staff.dk">Mail</a></div><p>Mette Krogh Hansen startede firmaet i 2009.</p>' },
  'https://founders.dk/': { body: '<a href="/team">Team</a><p>info@founders.dk</p>' },
  'https://founders.dk/team': { body: '<p>Mette Krogh Hansen startede firmaet i 2009.</p><p>Skriv til mette@founders.dk</p>' },
  'https://prose.dk/': { body: '<a href="/team">Team</a><p>info@prose.dk</p>' },
  'https://prose.dk/team': { body: '<p>Mette Krogh Hansen startede firmaet i 2009.</p>' },
  'https://people.dk/team': {
    body: '<div><h3>Mette Hansen</h3><p>CEO</p><a href="mailto:mette@people.dk">Mail</a></div><div><h3>Jonas Berg</h3><p>Designer</p></div>',
  },
});

/** info@ addresses are valid, everything else invalid. */
const stubVerifier = {
  verify: async (address: string) => ({
    address,
    verification: address.startsWith('info@') ? ('valid' as const) : ('invalid' as const),
    mxHost: 'mx.test',
    reason: 'stub',
  }),
  /** The people job's pattern probe: no candidate is accepted. */
  probeDomain: async (domain: string, groups: unknown[][]) => ({
    domain,
    mxHost: 'mx.test',
    catchAll: false,
    accepted: groups.map(() => null),
    results: [],
    reason: null,
  }),
} as unknown as Verifier;

/** Brave knows Beta ApS by its LinkedIn page and its own site. */
const braveFetch = fakeFetch({
  [BRAVE_ENDPOINT]: (url) => ({
    body: JSON.stringify({
      web: {
        results:
          url.searchParams.get('q') === 'Beta ApS'
            ? [{ url: 'https://www.linkedin.com/company/beta' }, { url: 'https://beta.dk/' }]
            : [],
      },
    }),
  }),
});

function deps(local: SourceAdapter<unknown>): PipelineDeps {
  const limiter = new RateLimiter(1);
  return {
    sql: db.sql,
    log: silentLog,
    adapters: {
      local,
      web: local,
      launches: local,
      domains: domainsAdapter(braveClient({ apiKey: 'k', fetch: braveFetch, requestsPerSecond: 1_000 })),
      drop: dropAdapter(() => db.sql),
    } as AdapterRegistry,
    crawl: { fetch: sites, limiter, robots: new RobotsCache({ fetch: sites, limiter }) },
    verifier: stubVerifier,
  };
}

const LOCAL: CreateSearchRequest = { kind: 'local', params: { niche: 'dentists', location: 'Testby' } };

async function waitFor(searchId: string, statuses: SearchStatus[], timeoutMs = 20_000) {
  const start = Date.now();
  for (;;) {
    const s = await getSearch(db.sql, 'u1', searchId);
    if (s && statuses.includes(s.status)) return s;
    if (Date.now() - start > timeoutMs) throw new Error(`search still ${s?.status}`);
    await sleep(25);
  }
}

async function run(local: SourceAdapter<unknown>, req: CreateSearchRequest = LOCAL, limit = 100, until: SearchStatus[] = ['done', 'failed']) {
  await ensureAccount(db.sql, 'u1');
  const search = await createSearch(db.sql, 'u1', req, limit);
  const runner = new Runner(deps(local), { concurrency: 4, pollMs: 20 });
  runner.start();
  try {
    return await waitFor(search.id, until);
  } finally {
    await runner.stop(5_000);
  }
}

describe('pipeline', () => {
  it('runs a drop search from the feed', async () => {
    await db.sql`truncate feed_items`;
    await ensureAccount(db.sql, 'u1');
    await storeItems(db.sql, [
      { source: 'show_hn', sourceRef: '1', name: 'Alpha', website: 'https://alpha.dk', launchedAt: new Date() },
      { source: 'yc', sourceRef: 'beta', name: 'Beta', website: 'https://beta.dk' },
    ]);
    const drop = await createDrop(db.sql, 'u1', { name: 'Everything' });
    const [ran] = await runDueDrops(db.sql, silentLog);
    expect(ran).toMatchObject({ dropId: drop.id, outcome: 'delivered' });
    const runner = new Runner(deps(adapterOf([])), { concurrency: 4, pollMs: 20 });
    runner.start();
    try {
      const [search] = await db.sql<{ id: string }[]>`select id from searches where drop_id = ${drop.id}`;
      const final = await waitFor(search!.id, ['done', 'failed']);
      expect(final).toMatchObject({ kind: 'drop', status: 'done', companiesFound: 2, emailsValid: 2 });
      expect(final.params).toMatchObject({ dropId: drop.id, dropName: 'Everything' });
    } finally {
      await runner.stop(5_000);
    }
  });

  it('finds, dedupes, crawls and verifies a search end to end', async () => {
    await suppress(db.sql, { domain: 'optedout.dk' }, 'bot_page');
    const final = await run(
      adapterOf([
        { name: 'Alpha', website: 'https://alpha.dk', source: 'test', phone: '+45 1' },
        { name: 'Alpha again', website: 'http://www.alpha.dk/om-os', source: 'test' },
        { name: 'Beta', website: 'beta.dk', source: 'test' },
        { name: 'On Facebook', website: 'https://facebook.com/somebiz', source: 'test' },
        { name: 'No mail', website: 'https://nomail.dk', source: 'test' },
        { name: 'Blocked', website: 'https://blocked.dk', source: 'test' },
        { name: 'Opted out', website: 'https://optedout.dk', source: 'test' },
        { name: 'Opted out shop', website: 'https://shop.optedout.dk', source: 'test' },
        { name: 'Bad URL', website: 'not a url', source: 'test' },
      ]),
    );
    expect(final).toMatchObject({
      status: 'done',
      error: null,
      companiesFound: 4,
      companiesCrawled: 4,
      emailsFound: 4,
      emailsValid: 2,
    });
    expect(final.startedAt).not.toBeNull();
    expect(final.finishedAt).not.toBeNull();

    const companies = await db.sql<{ domain: string; crawl_status: string }[]>`
      select domain, crawl_status from companies where search_id = ${final.id} order by domain`;
    expect(companies).toEqual([
      { domain: 'alpha.dk', crawl_status: 'done' },
      { domain: 'beta.dk', crawl_status: 'done' },
      { domain: 'blocked.dk', crawl_status: 'blocked' },
      { domain: 'nomail.dk', crawl_status: 'done' },
    ]);
    const emails = await db.sql<{ address: string; kind: string; verification: string }[]>`
      select address, kind, verification from emails where search_id = ${final.id} order by address`;
    expect(emails).toEqual([
      { address: 'info@alpha.dk', kind: 'generic', verification: 'valid' },
      { address: 'info@beta.dk', kind: 'generic', verification: 'valid' },
      { address: 'mette@beta.dk', kind: 'personal', verification: 'invalid' },
      { address: 'ole@alpha.dk', kind: 'personal', verification: 'invalid' },
    ]);
    // Only the two valid addresses are charged.
    const [usage] = await db.sql<{ emails_verified: number }[]>`select emails_verified from usage where clerk_user_id = 'u1'`;
    expect(usage?.emails_verified).toBe(2);
    const billed = await db.sql`select address from billed_emails where clerk_user_id = 'u1' order by address`;
    expect(billed).toEqual([{ address: 'info@alpha.dk' }, { address: 'info@beta.dk' }]);
    const open = await db.sql`select 1 from jobs where search_id = ${final.id} and status in ('queued', 'running')`;
    expect(open).toHaveLength(0);
  });

  it('runs a domains search: domains as given, names through web search', async () => {
    const req: CreateSearchRequest = {
      kind: 'domains',
      params: { items: ['https://www.alpha.dk/om-os', 'Beta ApS', 'Nobody Knows Us', 'someone@gmail.com', 'facebook.com'] },
    };
    const final = await run(adapterOf([]), req, 5);
    expect(final).toMatchObject({ kind: 'domains', status: 'done', companiesFound: 2, emailsValid: 2 });
    const companies = await db.sql`select name, domain, source from companies where search_id = ${final.id} order by domain`;
    expect(companies).toEqual([
      { name: 'Alpha', domain: 'alpha.dk', source: 'list' },
      { name: 'Beta ApS', domain: 'beta.dk', source: 'brave' },
    ]);
    const [row] = await db.sql`select source_requests from searches where id = ${final.id}`;
    expect(row).toEqual({ source_requests: 2 });
  });

  it('queues lead.ready per company with a valid address, then search.finished', async () => {
    await ensureAccount(db.sql, 'u1');
    const [hook] = await db.sql<{ id: string }[]>`
      insert into webhooks (clerk_user_id, url, secret, events)
      values ('u1', 'https://hooks.example.com/x', 'whsec_eA==', '{lead.ready,search.finished}')
      returning id`;
    const [dropsOnly] = await db.sql<{ id: string }[]>`
      insert into webhooks (clerk_user_id, url, secret, events, scope)
      values ('u1', 'https://hooks.example.com/y', 'whsec_eA==', '{lead.ready,search.finished}', 'drops')
      returning id`;
    const final = await run(
      adapterOf([
        { name: 'Alpha', website: 'https://alpha.dk', source: 'test' },
        { name: 'Beta', website: 'https://beta.dk', source: 'test' },
        { name: 'No mail', website: 'https://nomail.dk', source: 'test' },
      ]),
    );
    expect(final.status).toBe('done');
    const queued = await db.sql<{ event: string; domain: string | null }[]>`
      select d.event, c.domain from webhook_deliveries d left join companies c on c.id = d.company_id
      where d.webhook_id = ${hook!.id} order by d.event, c.domain`;
    expect(queued).toEqual([
      { event: 'lead.ready', domain: 'alpha.dk' },
      { event: 'lead.ready', domain: 'beta.dk' },
      { event: 'search.finished', domain: null },
    ]);
    expect(await db.sql`select 1 from webhook_deliveries where webhook_id = ${dropsOnly!.id}`).toHaveLength(0);
  });

  it('stops finding at the search limit', async () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ name: `C${i}`, website: `https://c${i}.dk`, source: 'test' }));
    const final = await run(adapterOf(many), LOCAL, 3);
    expect(final.companiesFound).toBe(3);
  });

  it('fails the search with quota_exceeded when the monthly quota runs out', async () => {
    await ensureAccount(db.sql, 'u1');
    const period = new Date().toISOString().slice(0, 7);
    await db.sql`insert into usage (clerk_user_id, period, emails_verified) values ('u1', ${period}, 49)`;
    const final = await run(
      adapterOf([
        { name: 'Beta', website: 'https://beta.dk', source: 'test' },
        { name: 'Alpha', website: 'https://alpha.dk', source: 'test' },
      ]),
    );
    expect(final.status).toBe('failed');
    expect(final.error).toBe('quota_exceeded');
    expect(final.emailsValid).toBe(1);
    const [usage] = await db.sql<{ emails_verified: number }[]>`select emails_verified from usage where clerk_user_id = 'u1'`;
    expect(usage?.emails_verified).toBe(50);
    // The valid address that did not fit stays unchecked, so it is never shown.
    const valid = await db.sql`select 1 from emails where search_id = ${final.id} and verification = 'valid'`;
    expect(valid).toHaveLength(1);
  });

  it('fails the search with the adapter message on a permanent error', async () => {
    const broken = adapterOf(() => ({
      [Symbol.asyncIterator]: () => ({
        next: () => Promise.reject(new PermanentError('web search is not configured on this server (BRAVE_SEARCH_API_KEY is not set)')),
      }),
    }));
    const final = await run(broken, { kind: 'web', params: { keyword: 'x' } });
    expect(final.status).toBe('failed');
    expect(final.error).toMatch(/BRAVE_SEARCH_API_KEY/);
    const [job] = await db.sql<{ attempts: number; status: string }[]>`select attempts, status from jobs where search_id = ${final.id}`;
    expect(job).toEqual({ attempts: 1, status: 'failed' });
  });

  it('records paid source requests and cache hits on the search', async () => {
    const counting: SourceAdapter<unknown> = {
      kind: 'web',
      async *find(_params, ctx) {
        ctx.onUsage?.('request');
        ctx.onUsage?.('request');
        ctx.onUsage?.('cache_hit');
        yield* [];
      },
    };
    const final = await run(counting, { kind: 'web', params: { keyword: 'x' } });
    const [row] = await db.sql`select source_requests, source_cache_hits from searches where id = ${final.id}`;
    expect(row).toEqual({ source_requests: 2, source_cache_hits: 1 });
  });

  it('pauses the source, alerts and fails with source_unavailable when Brave refuses us', async () => {
    const sent: Alert[] = [];
    const refused: SourceAdapter<unknown> = {
      kind: 'web',
      async *find() {
        yield* [];
        throw new SourceUnavailableError('brave', 'the monthly quota or spend limit is reached (429)');
      },
    };
    await ensureAccount(db.sql, 'u1');
    const search = await createSearch(db.sql, 'u1', { kind: 'web', params: { keyword: 'x' } }, 10);
    const runner = new Runner({ ...deps(refused), alert: { send: async (a) => (sent.push(a), true) } }, { concurrency: 1, pollMs: 10 });
    runner.start();
    try {
      const final = await waitFor(search.id, ['failed']);
      expect(final.error).toBe('source_unavailable');
    } finally {
      await runner.stop(5_000);
    }
    const [pause] = await db.sql`select source, reason from source_pauses`;
    expect(pause).toEqual({ source: 'brave', reason: 'the monthly quota or spend limit is reached (429)' });
    expect(sent.map((a) => a.key)).toEqual(['source-unavailable:brave']);
  });

  it('alerts when Brave spend passes 80% of the monthly budget', async () => {
    const sent: Alert[] = [];
    const counting: SourceAdapter<unknown> = {
      kind: 'web',
      async *find(_params, ctx) {
        for (let i = 0; i < 9; i++) ctx.onUsage?.('request');
        yield* [];
      },
    };
    await ensureAccount(db.sql, 'u1');
    const search = await createSearch(db.sql, 'u1', { kind: 'web', params: { keyword: 'x' } }, 10);
    const budget = { monthlyUsd: 0.05, costPer1000Usd: 5 };
    const runner = new Runner({ ...deps(counting), braveBudget: budget, alert: { send: async (a) => (sent.push(a), true) } }, { concurrency: 1, pollMs: 10 });
    runner.start();
    try {
      await waitFor(search.id, ['done']);
    } finally {
      await runner.stop(5_000);
    }
    expect(sent.map((a) => a.key)).toEqual([`brave-budget:${new Date().toISOString().slice(0, 7)}:80`]);
  });

  it('marks a search with no companies done', async () => {
    const final = await run(adapterOf([]));
    expect(final).toMatchObject({ status: 'done', companiesFound: 0 });
  });

  it('hands running jobs back to the queue on shutdown without spending an attempt', async () => {
    let started = false;
    const slow = adapterOf(async function* () {
      started = true;
      await sleep(10_000);
      yield { name: 'Late', website: 'https://late.dk', source: 'test' };
    });
    await ensureAccount(db.sql, 'u1');
    const search = await createSearch(db.sql, 'u1', LOCAL, 10);
    const runner = new Runner(deps(slow), { concurrency: 2, pollMs: 10 });
    runner.start();
    while (!started) await sleep(10);
    expect(runner.inFlight).toBe(1);
    await runner.stop(50);
    const [job] = await db.sql<{ status: string; attempts: number }[]>`select status, attempts from jobs where search_id = ${search.id}`;
    expect(job).toEqual({ status: 'queued', attempts: 0 });
    expect(runner.inFlight).toBe(0);
  });

  it('keeps a canceled search canceled and skips its remaining work', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const gated = adapterOf(async function* () {
      yield { name: 'Alpha', website: 'https://alpha.dk', source: 'test' };
      await gate;
      yield { name: 'Beta', website: 'https://beta.dk', source: 'test' };
    });
    await ensureAccount(db.sql, 'u1');
    const search = await createSearch(db.sql, 'u1', LOCAL, 10);
    const runner = new Runner(deps(gated), { concurrency: 1, pollMs: 10 });
    runner.start();
    try {
      for (;;) {
        const [c] = await db.sql`select 1 from companies where search_id = ${search.id}`;
        if (c) break;
        await sleep(10);
      }
      await db.sql`update searches set status = 'canceled', finished_at = now() where id = ${search.id}`;
      await db.sql`update jobs set status = 'canceled' where search_id = ${search.id} and status = 'queued'`;
      release();
      await sleep(300);
    } finally {
      await runner.stop(2_000);
    }
    const s = await getSearch(db.sql, 'u1', search.id);
    expect(s?.status).toBe('canceled');
    const emails = await db.sql`select 1 from emails where search_id = ${search.id}`;
    expect(emails).toHaveLength(0);
  });
});

const DAY = 86_400_000;

function fetchedHosts(): Set<string> {
  return new Set(sites.calls.map((c) => new URL(c.url).hostname));
}

async function cacheRow(domain: string, row: { status?: string; hasPersonal?: boolean; recheckInDays: number }) {
  await db.sql`
    insert into domains (domain, crawl_status, crawled_at, has_personal, recheck_at)
    values (${domain}, ${row.status ?? 'done'}, now() - interval '10 days', ${row.hasPersonal ?? false},
            now() + ${row.recheckInDays} * interval '1 day')
  `;
}

async function cacheEmail(domain: string, address: string, firstSeen = '2026-01-15T00:00:00Z') {
  await db.sql`
    insert into domain_emails (domain, address, source_url, first_seen, last_seen)
    values (${domain}, ${address}, ${`https://${domain}/kontakt`}, ${firstSeen}, ${firstSeen})
  `;
}

describe('people', () => {
  it('stores the people a site names, links their printed addresses and queues a people job', async () => {
    const final = await run(adapterOf([{ name: 'People', website: 'https://people.dk', source: 'test' }]));
    const people = await db.sql`select first_name, last_name, title, seniority, source, source_url from people where search_id = ${final.id} order by first_name`;
    expect(people).toEqual([
      { first_name: 'Jonas', last_name: 'Berg', title: 'Designer', seniority: 'staff', source: 'page', source_url: 'https://people.dk/team' },
      { first_name: 'Mette', last_name: 'Hansen', title: 'CEO', seniority: 'founder', source: 'page', source_url: 'https://people.dk/team' },
    ]);
    const emails = await db.sql`
      select address, first_name, last_name, title, seniority, found_via, confidence, person_id is not null as linked
      from emails where search_id = ${final.id} order by address`;
    expect(emails).toEqual([
      { address: 'info@people.dk', first_name: null, last_name: null, title: null, seniority: null, found_via: 'page', confidence: 60, linked: false },
      { address: 'mette@people.dk', first_name: 'Mette', last_name: 'Hansen', title: 'CEO', seniority: 'founder', found_via: 'page', confidence: 90, linked: true },
    ]);
    // The API shows the person on the address, decision makers first.
    const page = await listCompanies(db.sql, 'u1', final.id, { limit: 10 });
    expect(page?.companies[0]?.emails.map((e) => [e.address, e.person?.title ?? null, e.foundVia, e.confidence])).toEqual([
      ['mette@people.dk', 'CEO', 'page', 90],
      ['info@people.dk', null, 'page', 60],
    ]);
    const csv = await exportRows(db.sql, 'u1', final.id, {});
    expect(csv.map((r) => [r.email, r.first_name, r.seniority, r.found_via, r.confidence])).toEqual([
      ['mette@people.dk', 'Mette', 'founder', 'page', '90'],
      ['info@people.dk', null, null, 'page', '60'],
    ]);
    const jobs = await db.sql`select type from jobs where search_id = ${final.id} and type = 'people'`;
    expect(jobs).toHaveLength(1);
    // The cache keeps the names for the next search, never the personal address.
    const cached = await db.sql`select first_name, last_name, seniority from domain_people where domain = 'people.dk' order by position`;
    expect(cached).toEqual([
      { first_name: 'Mette', last_name: 'Hansen', seniority: 'founder' },
      { first_name: 'Jonas', last_name: 'Berg', seniority: 'staff' },
    ]);
  });

  it('serves the people of a cached domain, and classifies cached addresses', async () => {
    await cacheRow('cached.dk', { recheckInDays: 30 });
    await cacheEmail('cached.dk', 'info@cached.dk');
    await db.sql`
      insert into domain_people (domain, first_name, last_name, title, seniority, source_url, position)
      values ('cached.dk', 'Ole', 'Berg', 'Partner', 'founder', 'https://cached.dk/team', 0)
    `;
    const final = await run(adapterOf([{ name: 'Cached', website: 'https://cached.dk', source: 'test' }]));
    const emails = await db.sql`select address, kind, found_via, confidence from emails where search_id = ${final.id}`;
    expect(emails).toEqual([{ address: 'info@cached.dk', kind: 'generic', found_via: 'cache', confidence: 60 }]);
    const people = await db.sql`select first_name, last_name, title, seniority from people where search_id = ${final.id}`;
    expect(people).toEqual([{ first_name: 'Ole', last_name: 'Berg', title: 'Partner', seniority: 'founder' }]);
  });
});

describe('people step', () => {
  it('asks Claude about a domain without decision makers once in 90 days', async () => {
    let calls = 0;
    const ai: Ai = {
      ready: async () => true,
      async structured(req) {
        calls++;
        return { data: req.schema.parse({ people: [] }), model: 'fake', usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }, costUsd: 0 };
      },
    };
    await ensureAccount(db.sql, 'u1');
    // A personal address on the page sends every search back to the site, so both searches crawl it.
    for (let n = 0; n < 2; n++) {
      const search = await createSearch(db.sql, 'u1', LOCAL, 10);
      const runner = new Runner({ ...deps(adapterOf([{ name: 'Staff', website: 'https://staff.dk', source: 'test' }])), ai }, { concurrency: 4, pollMs: 20 });
      runner.start();
      try {
        await waitFor(search.id, ['done', 'failed']);
      } finally {
        await runner.stop(5_000);
      }
    }
    expect(calls).toBe(1);
  });
});

describe('crawl cache', () => {
  it('serves a fresh domain without personal addresses from the cache', async () => {
    await cacheRow('cached.dk', { recheckInDays: 30 });
    await cacheEmail('cached.dk', 'info@cached.dk');
    sites.calls.length = 0;
    const final = await run(adapterOf([{ name: 'Cached', website: 'https://cached.dk', source: 'test' }]));
    expect(fetchedHosts().has('cached.dk')).toBe(false);
    expect(final).toMatchObject({ status: 'done', companiesCrawled: 1, emailsFound: 1, emailsValid: 1 });
    const emails = await db.sql`select address, kind, source_url, verification from emails where search_id = ${final.id}`;
    expect(emails).toEqual([
      { address: 'info@cached.dk', kind: 'generic', source_url: 'https://cached.dk/kontakt', verification: 'valid' },
    ]);
    // Cached or not, a valid address is charged.
    const [usage] = await db.sql<{ emails_verified: number }[]>`select emails_verified from usage where clerk_user_id = 'u1'`;
    expect(usage?.emails_verified).toBe(1);
  });

  it('serves a fresh blocked domain from the cache without emails', async () => {
    await cacheRow('alpha.dk', { status: 'blocked', hasPersonal: true, recheckInDays: 3 });
    sites.calls.length = 0;
    const final = await run(adapterOf([{ name: 'Alpha', website: 'https://alpha.dk', source: 'test' }]));
    expect(fetchedHosts().has('alpha.dk')).toBe(false);
    const [company] = await db.sql`select crawl_status from companies where search_id = ${final.id}`;
    expect(company).toEqual({ crawl_status: 'blocked' });
  });

  it('crawls a fresh domain again when it had personal addresses', async () => {
    await cacheRow('beta.dk', { hasPersonal: true, recheckInDays: 30 });
    await cacheEmail('beta.dk', 'info@beta.dk');
    sites.calls.length = 0;
    const final = await run(adapterOf([{ name: 'Beta', website: 'https://beta.dk', source: 'test' }]));
    expect(fetchedHosts().has('beta.dk')).toBe(true);
    const emails = await db.sql`select address from emails where search_id = ${final.id} order by address`;
    expect(emails).toEqual([{ address: 'info@beta.dk' }, { address: 'mette@beta.dk' }]);
  });

  it('records a first crawl, caching generic addresses only', async () => {
    await run(
      adapterOf([
        { name: 'Beta', website: 'https://beta.dk', source: 'test' },
        { name: 'No mail', website: 'https://nomail.dk', source: 'test' },
        { name: 'Blocked', website: 'https://blocked.dk', source: 'test' },
      ]),
    );
    const domains = await db.sql<{ domain: string; crawl_status: string; has_personal: boolean; days: number }[]>`
      select domain, crawl_status, has_personal,
             round(extract(epoch from recheck_at - crawled_at) / 86400)::int as days
      from domains order by domain`;
    expect(domains).toEqual([
      { domain: 'beta.dk', crawl_status: 'done', has_personal: true, days: 90 },
      { domain: 'blocked.dk', crawl_status: 'blocked', has_personal: false, days: 7 },
      { domain: 'nomail.dk', crawl_status: 'done', has_personal: false, days: 90 },
    ]);
    const cached = await db.sql`select domain, address from domain_emails order by address`;
    expect(cached).toEqual([{ domain: 'beta.dk', address: 'info@beta.dk' }]);
    // The pages' text is kept for openers, without addresses, and not for a blocked site.
    const pages = await db.sql`select domain, url, text from domain_pages order by domain`;
    expect(pages).toEqual([
      { domain: 'beta.dk', url: 'https://beta.dk/', text: 'Write to or' },
      { domain: 'nomail.dk', url: 'https://nomail.dk/', text: 'No addresses here' },
    ]);
  });

  it('recrawls a stale domain, keeps first_seen and drops vanished addresses', async () => {
    await cacheRow('nomail.dk', { recheckInDays: -1 });
    await cacheEmail('nomail.dk', 'gone@nomail.dk');
    await cacheRow('beta.dk', { recheckInDays: -1 });
    await cacheEmail('beta.dk', 'info@beta.dk');
    sites.calls.length = 0;
    await run(
      adapterOf([
        { name: 'No mail', website: 'https://nomail.dk', source: 'test' },
        { name: 'Beta', website: 'https://beta.dk', source: 'test' },
      ]),
    );
    expect(fetchedHosts().has('nomail.dk')).toBe(true);
    expect(fetchedHosts().has('beta.dk')).toBe(true);
    const cached = await db.sql<{ address: string; first_seen: Date; last_seen: Date }[]>`
      select address, first_seen, last_seen from domain_emails order by address`;
    expect(cached.map((r) => r.address)).toEqual(['info@beta.dk']);
    expect(cached[0]!.first_seen.toISOString()).toBe('2026-01-15T00:00:00.000Z');
    expect(cached[0]!.last_seen.getTime()).toBeGreaterThan(Date.now() - 60_000);
    const [beta] = await db.sql<{ recheck_at: Date; has_personal: boolean }[]>`
      select recheck_at, has_personal from domains where domain = 'beta.dk'`;
    expect(beta!.has_personal).toBe(true);
    expect(beta!.recheck_at.getTime()).toBeGreaterThan(Date.now() + 89 * DAY);
  });

  it('never stores a suppressed address, in the search or the cache', async () => {
    await suppress(db.sql, { address: 'info@beta.dk' }, 'opt_out_page');
    const final = await run(adapterOf([{ name: 'Beta', website: 'https://beta.dk', source: 'test' }]));
    const emails = await db.sql`select address from emails where search_id = ${final.id}`;
    expect(emails).toEqual([{ address: 'mette@beta.dk' }]);
    const cached = await db.sql`select address from domain_emails`;
    expect(cached).toEqual([]);
  });

  it('does not serve a suppressed address from the cache', async () => {
    await cacheRow('cached.dk', { recheckInDays: 30 });
    await cacheEmail('cached.dk', 'info@cached.dk');
    await cacheEmail('cached.dk', 'salg@cached.dk');
    await db.sql`insert into suppressions (hash, kind) values (${addressHash('info@cached.dk')}, 'address')`;
    const final = await run(adapterOf([{ name: 'Cached', website: 'https://cached.dk', source: 'test' }]));
    const emails = await db.sql`select address from emails where search_id = ${final.id}`;
    expect(emails).toEqual([{ address: 'salg@cached.dk' }]);
  });

  it('hides addresses and domains suppressed after they were found from results and export', async () => {
    const final = await run(
      adapterOf([
        { name: 'Alpha', website: 'https://alpha.dk', source: 'test' },
        { name: 'Beta', website: 'https://beta.dk', source: 'test' },
      ]),
    );
    const before = await exportRows(db.sql, 'u1', final.id, {});
    expect(before.map((r) => r.email).sort()).toEqual(['info@alpha.dk', 'info@beta.dk', 'mette@beta.dk', 'ole@alpha.dk']);

    // Inserted directly, so the rows stay and only the read filter hides them.
    await db.sql`insert into suppressions (hash, kind) values (${addressHash('info@alpha.dk')}, 'address')`;
    await db.sql`insert into suppressions (hash, kind) values (${domainHash('beta.dk')}, 'domain')`;
    const after = await exportRows(db.sql, 'u1', final.id, {});
    expect(after.map((r) => r.email)).toEqual(['ole@alpha.dk']);
    const page = await listCompanies(db.sql, 'u1', final.id, { limit: 50 });
    expect(page?.total).toBe(1);
    expect(page?.companies.map((c) => [c.domain, c.emails.map((e) => e.address)])).toEqual([['alpha.dk', ['ole@alpha.dk']]]);
    const searched = await listCompanies(db.sql, 'u1', final.id, { limit: 50, q: 'info@alpha' });
    expect(searched?.total).toBe(0);
  });

  it('erases stored rows when an address or domain is suppressed', async () => {
    const final = await run(
      adapterOf([
        { name: 'Alpha', website: 'https://alpha.dk', source: 'test' },
        { name: 'Beta', website: 'https://beta.dk', source: 'test' },
      ]),
    );
    await suppress(db.sql, { address: 'INFO@alpha.dk' }, 'email');
    await suppress(db.sql, { domain: 'www.beta.dk' }, 'admin');
    const emails = await db.sql`select address from emails where search_id = ${final.id} order by address`;
    expect(emails).toEqual([{ address: 'ole@alpha.dk' }]);
    const cached = await db.sql`select domain from domains order by domain`;
    expect(cached).toEqual([{ domain: 'alpha.dk' }]);
    expect(await db.sql`select address from domain_emails`).toEqual([]);
  });

  it('never caches webmail or addresses on other domains, and crawls such domains again', async () => {
    const final = await run(
      adapterOf([
        { name: 'Freemail', website: 'https://freemail.dk', source: 'test' },
        { name: 'Agency only', website: 'https://agencyonly.dk', source: 'test' },
      ]),
    );
    const emails = await db.sql`select address, kind from emails where search_id = ${final.id} order by address`;
    expect(emails).toEqual([
      { address: 'hello@webagency.dk', kind: 'generic' },
      { address: 'info@gmail.com', kind: 'personal' },
    ]);
    expect(await db.sql`select address from domain_emails`).toEqual([]);
    const domains = await db.sql`select domain, has_personal from domains order by domain`;
    expect(domains).toEqual([
      { domain: 'agencyonly.dk', has_personal: true },
      { domain: 'freemail.dk', has_personal: true },
    ]);
  });
});

describe('greylisting', () => {
  const greyVerifier = {
    verify: async (address: string) => ({ address, verification: 'unknown' as const, mxHost: 'mx.test', reason: 'rcpt_tempfail_451' }),
  } as unknown as Verifier;

  async function seedEmail() {
    await ensureAccount(db.sql, 'u1');
    const search = await createSearch(db.sql, 'u1', LOCAL, 10);
    await db.sql`update searches set status = 'running' where id = ${search.id}`;
    const [company] = await db.sql<{ id: string }[]>`
      insert into companies (search_id, clerk_user_id, name, domain, website, source, crawl_status)
      values (${search.id}, 'u1', 'Grey', 'grey.dk', 'https://grey.dk', 'test', 'done') returning id
    `;
    const [email] = await db.sql<{ id: string }[]>`
      insert into emails (company_id, search_id, clerk_user_id, address, kind)
      values (${company!.id}, ${search.id}, 'u1', 'info@grey.dk', 'generic') returning id
    `;
    return { searchId: search.id, emailId: email!.id };
  }

  function verifyJob(payload: Record<string, unknown>, searchId: string): Job {
    return { id: '1', type: 'verify', payload, searchId, attempts: 1, maxAttempts: 3 };
  }

  it('asks again in ten minutes, twice, then settles as unknown', async () => {
    const { searchId, emailId } = await seedEmail();
    await db.sql`delete from jobs`;
    const now = new Date('2026-10-13T12:00:00Z');
    const d = { ...deps(adapterOf([])), verifier: greyVerifier, now: () => now };
    const signal = new AbortController().signal;

    await runVerify(d, verifyJob({ emailId }, searchId), signal);
    const [retry] = await db.sql<{ payload: { retry: number }; run_after: Date }[]>`select payload, run_after from jobs where type = 'verify'`;
    expect(retry?.payload.retry).toBe(1);
    expect(retry?.run_after.getTime()).toBe(now.getTime() + GREYLIST_DELAY_MS);
    expect((await db.sql`select verification from emails where id = ${emailId}`)[0]?.verification).toBeNull();

    await runVerify(d, verifyJob({ emailId, retry: GREYLIST_RETRIES }, searchId), signal);
    expect((await db.sql`select verification from emails where id = ${emailId}`)[0]?.verification).toBe('unknown');
    expect(await db.sql`select 1 from jobs where type = 'verify'`).toHaveLength(1);
  });

  it('puts a paced check back in the queue without counting it as a retry', async () => {
    const { searchId, emailId } = await seedEmail();
    await db.sql`delete from jobs`;
    const now = new Date('2026-10-13T12:00:00Z');
    const paced = {
      verify: async (address: string) => ({ address, verification: 'unknown' as const, mxHost: 'mx.test', reason: 'smtp_paced', retryAfterMs: 30_000 }),
    } as unknown as Verifier;
    const d = { ...deps(adapterOf([])), verifier: paced, now: () => now };
    await runVerify(d, verifyJob({ emailId, retry: GREYLIST_RETRIES }, searchId), new AbortController().signal);
    const [again] = await db.sql<{ payload: { retry: number }; run_after: Date }[]>`select payload, run_after from jobs where type = 'verify'`;
    expect(again?.payload.retry).toBe(GREYLIST_RETRIES);
    expect(again!.run_after.getTime() - now.getTime()).toBeGreaterThanOrEqual(30_000);
    expect(again!.run_after.getTime() - now.getTime()).toBeLessThan(90_000);
    expect((await db.sql`select verification from emails where id = ${emailId}`)[0]?.verification).toBeNull();
  });

  /** A logger that keeps the fields of every info and warn line. */
  function recordingLog(lines: Array<Record<string, unknown>>): typeof silentLog {
    const push = (o: Record<string, unknown>) => void lines.push(o);
    const log = { info: push, warn: push, error: () => undefined, debug: () => undefined, child: () => log };
    return log as unknown as typeof silentLog;
  }

  const blockedVerifier = (reason = 'mx_only_port25_blocked') =>
    ({ verify: async (address: string) => ({ address, verification: 'unknown' as const, mxHost: 'aspmx.l.google.com', reason }) }) as unknown as Verifier;

  it('waits 10, 20, 40 minutes and up to 2 hours when we could not probe, never as a retry', () => {
    const none = () => 0;
    const waits = [0, 1, 2, 3, 4, 5].map((n) => capacityDelayMs('mx_only_port25_blocked', n, 0, none) / 60_000);
    expect(waits).toEqual([10, 20, 40, 80, 120, 120]);
    expect(capacityDelayMs('smtp_paced', 0, 30_000, none)).toBe(60_000);
    expect(capacityDelayMs('smtp_paced', 0, 5 * 60_000, none)).toBe(5 * 60_000);
    expect(capacityDelayMs('smtp_throttled', 30, 0, () => 1)).toBe(CAPACITY_MAX_DELAY_MS);
  });

  it('puts a check we could not probe back in the queue, in the same job row, until a real answer comes', async () => {
    const { searchId, emailId } = await seedEmail();
    await db.sql`delete from jobs`;
    const [row] = await db.sql<{ id: string }[]>`
      insert into jobs (type, payload, search_id, status, attempts, max_attempts, locked_at)
      values ('verify', ${db.sql.json({ emailId, retry: GREYLIST_RETRIES })}, ${searchId}, 'running', 3, 3, now())
      returning id::text as id
    `;
    let now = new Date('2026-10-13T12:00:00Z');
    const logged: Array<Record<string, unknown>> = [];
    const log = recordingLog(logged);
    let verifier = blockedVerifier();
    const d = () => ({ ...deps(adapterOf([])), log, verifier, now: () => now });
    const job = async () => {
      const [j] = await db.sql<{ payload: Record<string, unknown>; run_after: Date; status: string; attempts: number }[]>`
        select payload, run_after, status, attempts from jobs where type = 'verify'`;
      return j!;
    };

    // Out of greylisting retries already, and still not settled: our side is not the server's answer.
    await runVerify(d(), { id: row!.id, type: 'verify', payload: { emailId, retry: GREYLIST_RETRIES }, searchId, attempts: 3, maxAttempts: 3 }, new AbortController().signal);
    let j = await job();
    expect(j).toMatchObject({ status: 'queued', attempts: 2 });
    expect(j.payload).toMatchObject({ retry: GREYLIST_RETRIES, capacity: true, capacityDefers: 1, capacitySince: now.toISOString() });
    const wait = j.run_after.getTime() - now.getTime();
    expect(wait).toBeGreaterThanOrEqual(10 * 60_000);
    expect(wait).toBeLessThanOrEqual(12 * 60_000);
    expect((await db.sql`select verification from emails where id = ${emailId}`)[0]?.verification).toBeNull();
    expect(logged).toContainEqual(expect.objectContaining({ searchId, emailId, reason: 'mx_only_port25_blocked', defers: 1 }));
    // The search waits for it, and the escalation logic can see it.
    expect(await maybeFinishSearch(db.sql, searchId)).toBe(false);
    expect(await queuedChecks(db.sql, searchId)).toEqual({ queued: 1, capacity: 1 });

    // Throttled again later: twice as long. Then a real answer settles it.
    now = new Date(now.getTime() + wait);
    await db.sql`update jobs set status = 'running'`;
    verifier = blockedVerifier('smtp_throttled');
    await runVerify(d(), { id: row!.id, type: 'verify', payload: j.payload, searchId, attempts: 3, maxAttempts: 3 }, new AbortController().signal);
    j = await job();
    expect(j.payload).toMatchObject({ capacityDefers: 2, capacitySince: '2026-10-13T12:00:00.000Z' });
    expect(j.run_after.getTime() - now.getTime()).toBeGreaterThanOrEqual(20 * 60_000);
    expect(await db.sql`select 1 from jobs`).toHaveLength(1);

    await db.sql`update jobs set status = 'running'`;
    verifier = stubVerifier;
    await runVerify(d(), { id: row!.id, type: 'verify', payload: j.payload, searchId, attempts: 3, maxAttempts: 3 }, new AbortController().signal);
    expect((await db.sql`select verification from emails where id = ${emailId}`)[0]?.verification).toBe('valid');
  });

  it('settles unknown, saying why, once a check has waited for capacity past the deadline', async () => {
    const { searchId, emailId } = await seedEmail();
    await db.sql`delete from jobs`;
    const now = new Date('2026-10-15T12:00:01Z');
    const logged: Array<Record<string, unknown>> = [];
    const log = recordingLog(logged);
    const d = { ...deps(adapterOf([])), log, verifier: blockedVerifier('smtp_paced'), now: () => now };
    const since = new Date(now.getTime() - CAPACITY_DEADLINE_MS + 1_000).toISOString();
    await runVerify(d, verifyJob({ emailId, capacityDefers: 20, capacitySince: since }, searchId), new AbortController().signal);
    expect((await db.sql`select verification from emails where id = ${emailId}`)[0]?.verification).toBeNull();
    expect(await queuedChecks(db.sql, searchId)).toEqual({ queued: 1, capacity: 1 });

    await db.sql`delete from jobs`;
    const late = new Date(now.getTime() - CAPACITY_DEADLINE_MS).toISOString();
    await runVerify(d, verifyJob({ emailId, capacityDefers: 21, capacitySince: late }, searchId), new AbortController().signal);
    expect((await db.sql`select verification from emails where id = ${emailId}`)[0]?.verification).toBe('unknown');
    expect(await db.sql`select 1 from jobs where type = 'verify'`).toHaveLength(0);
    expect(logged).toContainEqual(expect.objectContaining({ searchId, emailId, reason: 'capacity_deadline', lastReason: 'smtp_paced' }));
  });

  it('keeps the capacity wait across a greylisting retry, so the deadline is overall', async () => {
    const { searchId, emailId } = await seedEmail();
    await db.sql`delete from jobs`;
    const now = new Date('2026-10-13T12:00:00Z');
    const d = { ...deps(adapterOf([])), verifier: greyVerifier, now: () => now };
    await runVerify(d, verifyJob({ emailId, capacity: true, capacityDefers: 3, capacitySince: '2026-10-13T10:00:00.000Z' }, searchId), new AbortController().signal);
    const [again] = await db.sql<{ payload: Record<string, unknown> }[]>`select payload from jobs where type = 'verify'`;
    expect(again?.payload).toEqual({ emailId, retry: 1, capacityDefers: 3, capacitySince: '2026-10-13T10:00:00.000Z' });
    // Waiting for the server now, not for us.
    expect(await queuedChecks(db.sql, searchId)).toEqual({ queued: 1, capacity: 0 });
  });
});

describe('check policy', () => {
  /** Valid for the addresses given, invalid otherwise; counts what it was asked. */
  function countingVerifier(valid: string[]) {
    const asked: string[] = [];
    return {
      asked,
      verify: async (address: string) => {
        asked.push(address);
        return { address, verification: valid.includes(address) ? ('valid' as const) : ('invalid' as const), mxHost: 'mx.test', reason: 'stub' };
      },
    };
  }

  type Seed = { address: string; kind: string; first?: string; last?: string; title?: string; seniority?: string };

  async function seedCompany(emails: Seed[], { checkInboxes = false } = {}) {
    await ensureAccount(db.sql, 'u1');
    const [hook] = await db.sql<{ id: string }[]>`
      insert into webhooks (clerk_user_id, url, secret, events) values ('u1', 'https://hooks.example.com/x', 'whsec_eA==', '{lead.ready}') returning id`;
    const search = await createSearch(db.sql, 'u1', LOCAL, 10);
    await db.sql`update searches set status = 'running', check_inboxes = ${checkInboxes} where id = ${search.id}`;
    await db.sql`delete from jobs`;
    const [company] = await db.sql<{ id: string }[]>`
      insert into companies (search_id, clerk_user_id, name, domain, website, source, crawl_status)
      values (${search.id}, 'u1', 'Acme', 'acme.dk', 'https://acme.dk', 'test', 'done') returning id
    `;
    const ids: Record<string, string> = {};
    for (const m of emails) {
      const [row] = await db.sql<{ id: string }[]>`
        insert into emails (company_id, search_id, clerk_user_id, address, kind, first_name, last_name, title, seniority)
        values (${company!.id}, ${search.id}, 'u1', ${m.address}, ${m.kind}, ${m.first ?? null}, ${m.last ?? null}, ${m.title ?? null}, ${m.seniority ?? null})
        returning id
      `;
      ids[m.address] = row!.id;
    }
    return { searchId: search.id, companyId: company!.id, ids, hookId: hook!.id };
  }

  const job = (emailId: string, searchId: string, extra: Record<string, unknown> = {}): Job => ({
    id: '1',
    type: 'verify',
    payload: { emailId, ...extra },
    searchId,
    attempts: 1,
    maxAttempts: 3,
  });
  const signal = new AbortController().signal;
  const row = async (id: string) =>
    (await db.sql<{ verification: string | null; skipped: string | null }[]>`select verification, skipped from emails where id = ${id}`)[0];
  const queued = async () =>
    db.sql<{ due: boolean; payload: Record<string, unknown> }[]>`select run_after <= now() as due, payload from jobs where type = 'verify' and status = 'queued'`;
  const mette: Seed = { address: 'mette.hansen@acme.dk', kind: 'personal', first: 'Mette', last: 'Hansen', title: 'CEO', seniority: 'founder' };

  it('leaves role inboxes unchecked and free once a named person is valid, and still settles the lead and finishes', async () => {
    const { searchId, companyId, ids, hookId } = await seedCompany([{ address: 'info@acme.dk', kind: 'generic' }, mette]);
    const v = countingVerifier(['mette.hansen@acme.dk', 'info@acme.dk']);
    const d = { ...deps(adapterOf([])), verifier: v as unknown as Verifier };
    // The fallback inbox waits for Mette.
    await runVerify(d, job(ids['info@acme.dk']!, searchId), signal);
    expect(await row(ids['info@acme.dk']!)).toEqual({ verification: null, skipped: null });
    await runVerify(d, job(ids['mette.hansen@acme.dk']!, searchId), signal);
    await db.sql`update jobs set status = 'done' where type = 'verify'`;
    await runVerify(d, job(ids['info@acme.dk']!, searchId, { deferred: true, defers: 1 }), signal);
    expect(await row(ids['info@acme.dk']!)).toEqual({ verification: null, skipped: 'role_inbox' });
    expect(v.asked).toEqual(['mette.hansen@acme.dk']);
    const [usage] = await db.sql<{ emails_verified: number }[]>`select emails_verified from usage where clerk_user_id = 'u1'`;
    expect(usage?.emails_verified).toBe(1);
    expect(await db.sql`select 1 from webhook_deliveries where webhook_id = ${hookId} and company_id = ${companyId}`).toHaveLength(1);
    expect(await maybeFinishSearch(db.sql, searchId)).toBe(true);
    const page = await listCompanies(db.sql, 'u1', searchId, { limit: 10 });
    expect(page?.companies[0]?.emails.map((x) => x.address)).toEqual(['mette.hansen@acme.dk']);
  });

  it('without check_inboxes, checks and charges one fallback inbox when no named person is valid', async () => {
    const bounced: Seed = { ...mette, address: 'mette@acme.dk' };
    const { searchId, ids } = await seedCompany([
      { address: 'jobs@acme.dk', kind: 'generic' },
      { address: 'info@acme.dk', kind: 'generic' },
      { address: 'sales@acme.dk', kind: 'generic' },
      bounced,
    ]);
    const v = countingVerifier(['info@acme.dk', 'sales@acme.dk', 'jobs@acme.dk']);
    const d = { ...deps(adapterOf([])), verifier: v as unknown as Verifier };
    // Only sales@ is the fallback: the others are left out at once, sales@ waits for Mette.
    await runVerify(d, job(ids['jobs@acme.dk']!, searchId), signal);
    await runVerify(d, job(ids['info@acme.dk']!, searchId), signal);
    await runVerify(d, job(ids['sales@acme.dk']!, searchId), signal);
    expect(await row(ids['jobs@acme.dk']!)).toEqual({ verification: null, skipped: 'role_inbox' });
    expect(await row(ids['info@acme.dk']!)).toEqual({ verification: null, skipped: 'role_inbox' });
    expect(await row(ids['sales@acme.dk']!)).toEqual({ verification: null, skipped: null });
    await runVerify(d, job(ids['mette@acme.dk']!, searchId), signal);
    expect(await row(ids['mette@acme.dk']!)).toEqual({ verification: 'invalid', skipped: null });
    await db.sql`update jobs set status = 'done' where type = 'verify'`;
    await runVerify(d, job(ids['sales@acme.dk']!, searchId, { deferred: true, defers: 1 }), signal);
    expect(v.asked).toEqual(['mette@acme.dk', 'sales@acme.dk']);
    expect(await row(ids['sales@acme.dk']!)).toEqual({ verification: 'valid', skipped: null });
    const [usage] = await db.sql<{ emails_verified: number }[]>`select emails_verified from usage where clerk_user_id = 'u1'`;
    expect(usage?.emails_verified).toBe(1);
    const page = await listCompanies(db.sql, 'u1', searchId, { limit: 10 });
    expect(page?.companies[0]?.emails.map((x) => x.address).sort()).toEqual(['mette@acme.dk', 'sales@acme.dk']);
  });

  it('without check_inboxes, never checks or charges privacy@, careers@ or refunds@ as the fallback', async () => {
    const { searchId, ids } = await seedCompany([
      { address: 'privacy@acme.dk', kind: 'generic' },
      { address: 'careers@acme.dk', kind: 'generic' },
      { address: 'refunds@acme.dk', kind: 'generic' },
    ]);
    const v = countingVerifier(['privacy@acme.dk', 'careers@acme.dk', 'refunds@acme.dk']);
    const d = { ...deps(adapterOf([])), verifier: v as unknown as Verifier };
    for (const address of ['privacy@acme.dk', 'careers@acme.dk', 'refunds@acme.dk']) {
      await runVerify(d, job(ids[address]!, searchId), signal);
      expect(await row(ids[address]!)).toEqual({ verification: null, skipped: 'role_inbox' });
    }
    expect(v.asked).toEqual([]);
    const [usage] = await db.sql<{ emails_verified: number }[]>`select emails_verified from usage where clerk_user_id = 'u1'`;
    expect(usage?.emails_verified ?? 0).toBe(0);
  });

  it('with check_inboxes, waits for the named people and checks the inbox only when none is valid', async () => {
    const { searchId, ids } = await seedCompany([{ address: 'info@acme.dk', kind: 'generic' }, mette], { checkInboxes: true });
    const v = countingVerifier(['info@acme.dk']);
    const d = { ...deps(adapterOf([])), verifier: v as unknown as Verifier };
    const now = Date.now();
    await runVerify(d, job(ids['info@acme.dk']!, searchId), signal);
    const [deferred] = await db.sql<{ payload: { deferred?: boolean; defers?: number }; run_after: Date }[]>`select payload, run_after from jobs where type = 'verify'`;
    expect(deferred?.payload).toMatchObject({ deferred: true, defers: 1 });
    expect(deferred!.run_after.getTime()).toBeGreaterThanOrEqual(now + CHECK_DEFER_MS - 5_000);
    // Mette settles: the wait ends at once.
    await runVerify(d, job(ids['mette.hansen@acme.dk']!, searchId), signal);
    expect((await queued())[0]?.due).toBe(true);
    await db.sql`update jobs set status = 'done' where type = 'verify'`;
    await runVerify(d, job(ids['info@acme.dk']!, searchId, { deferred: true, defers: 1 }), signal);
    expect(v.asked).toEqual(['mette.hansen@acme.dk', 'info@acme.dk']);
    expect(await row(ids['info@acme.dk']!)).toEqual({ verification: 'valid', skipped: null });
  });

  it('waits for the people job, and wakes when it is done', async () => {
    const { searchId, companyId, ids } = await seedCompany([{ address: 'info@acme.dk', kind: 'generic' }], { checkInboxes: true });
    await db.sql`insert into jobs (type, payload, search_id) values ('people', ${db.sql.json({ companyId })}, ${searchId})`;
    const v = countingVerifier(['info@acme.dk']);
    const d = { ...deps(adapterOf([])), verifier: v as unknown as Verifier };
    await runVerify(d, job(ids['info@acme.dk']!, searchId), signal);
    expect(v.asked).toEqual([]);
    expect((await queued())[0]?.due).toBe(false);
    await db.sql`update jobs set status = 'done' where type = 'people'`;
    await settleCompanyLead(d, companyId);
    expect((await queued())[0]?.due).toBe(true);
    await runVerify(d, job(ids['info@acme.dk']!, searchId, { deferred: true }), signal);
    expect(v.asked).toEqual(['info@acme.dk']);
  });

  it('leaves untitled people and unnamed addresses out once a named lead is valid', async () => {
    const { searchId, ids } = await seedCompany([
      { address: 'eva.lund@acme.dk', kind: 'personal', first: 'Eva', last: 'Lund' },
      { address: 'mh@acme.dk', kind: 'personal' },
      { address: 'ole.holm@acme.dk', kind: 'personal', first: 'Ole', last: 'Holm', title: 'Head of Sales', seniority: 'director' },
    ]);
    const v = countingVerifier(['ole.holm@acme.dk', 'eva.lund@acme.dk', 'mh@acme.dk']);
    const d = { ...deps(adapterOf([])), verifier: v as unknown as Verifier };
    await runVerify(d, job(ids['eva.lund@acme.dk']!, searchId), signal);
    await runVerify(d, job(ids['mh@acme.dk']!, searchId), signal);
    expect(await queued()).toHaveLength(2);
    await runVerify(d, job(ids['ole.holm@acme.dk']!, searchId), signal);
    await runVerify(d, job(ids['eva.lund@acme.dk']!, searchId, { deferred: true }), signal);
    await runVerify(d, job(ids['mh@acme.dk']!, searchId, { deferred: true }), signal);
    expect(v.asked).toEqual(['ole.holm@acme.dk']);
    expect(await row(ids['eva.lund@acme.dk']!)).toEqual({ verification: null, skipped: 'untitled' });
    expect(await row(ids['mh@acme.dk']!)).toEqual({ verification: null, skipped: 'unnamed' });
  });

  it('checks an untitled person when no decision maker or commercial person came back valid', async () => {
    const { searchId, ids } = await seedCompany([
      { address: 'eva.lund@acme.dk', kind: 'personal', first: 'Eva', last: 'Lund' },
      { address: 'ole.holm@acme.dk', kind: 'personal', first: 'Ole', last: 'Holm', title: 'Developer', seniority: 'staff' },
    ]);
    const v = countingVerifier(['ole.holm@acme.dk', 'eva.lund@acme.dk']);
    const d = { ...deps(adapterOf([])), verifier: v as unknown as Verifier };
    await runVerify(d, job(ids['ole.holm@acme.dk']!, searchId), signal);
    await runVerify(d, job(ids['eva.lund@acme.dk']!, searchId), signal);
    expect(v.asked).toEqual(['ole.holm@acme.dk', 'eva.lund@acme.dk']);
    expect(await row(ids['eva.lund@acme.dk']!)).toEqual({ verification: 'valid', skipped: null });
  });

  it('never checks off-target people, not even with no lead around, and never lets them wait', async () => {
    const { searchId, ids } = await seedCompany([
      { address: 'hr@acme.dk', kind: 'personal', first: 'Bo', last: 'Dam', title: 'HR Director', seniority: 'director' },
      { address: 'fin@acme.dk', kind: 'personal', first: 'Ida', last: 'Lund', title: 'CFO', seniority: 'executive' },
    ]);
    const v = countingVerifier([]);
    const d = { ...deps(adapterOf([])), verifier: v as unknown as Verifier };
    await runVerify(d, job(ids['hr@acme.dk']!, searchId), signal);
    await runVerify(d, job(ids['fin@acme.dk']!, searchId), signal);
    expect(v.asked).toEqual([]);
    expect(await queued()).toHaveLength(0);
    expect(await row(ids['hr@acme.dk']!)).toEqual({ verification: null, skipped: 'off_target' });
    expect(await row(ids['fin@acme.dk']!)).toEqual({ verification: null, skipped: 'off_target' });
  });

  it('stops waiting after MAX_CHECK_DEFERS defers or MAX_CHECK_WAIT_MS', async () => {
    const { searchId, ids } = await seedCompany([{ address: 'bo.dam@acme.dk', kind: 'personal', first: 'Bo', last: 'Dam' }, mette]);
    const v = countingVerifier([]);
    const d = { ...deps(adapterOf([])), verifier: v as unknown as Verifier };
    await runVerify(d, job(ids['bo.dam@acme.dk']!, searchId, { deferred: true, defers: MAX_CHECK_DEFERS }), signal);
    expect(v.asked).toEqual(['bo.dam@acme.dk']);
    await db.sql`update emails set verification = null where id = ${ids['bo.dam@acme.dk']!}`;
    const since = new Date(Date.now() - MAX_CHECK_WAIT_MS - 1_000).toISOString();
    await runVerify(d, job(ids['bo.dam@acme.dk']!, searchId, { deferred: true, defers: 1, deferredSince: since }), signal);
    expect(v.asked).toEqual(['bo.dam@acme.dk', 'bo.dam@acme.dk']);
  });

  it('records an address that became unnecessary during its check as skipped, not charged', async () => {
    const { searchId, ids } = await seedCompany([{ address: 'bo.dam@acme.dk', kind: 'personal', first: 'Bo', last: 'Dam' }, mette]);
    // Mette comes back valid while Bo's check is on the wire.
    const v = {
      verify: async (address: string) => {
        await db.sql`update emails set verification = 'valid' where id = ${ids['mette.hansen@acme.dk']!}`;
        return { address, verification: 'valid' as const, mxHost: 'mx.test', reason: 'stub' };
      },
    };
    const d = { ...deps(adapterOf([])), verifier: v as unknown as Verifier };
    await runVerify(d, job(ids['bo.dam@acme.dk']!, searchId, { deferred: true, defers: MAX_CHECK_DEFERS }), signal);
    expect(await row(ids['bo.dam@acme.dk']!)).toEqual({ verification: null, skipped: 'untitled' });
    expect(await db.sql`select 1 from usage where clerk_user_id = 'u1' and emails_verified > 0`).toHaveLength(0);
  });
});

describe('names read from addresses', () => {
  it('names anna.berg@ when nobody was printed for it, with less confidence and no title', async () => {
    const named = fakeFetch({
      'https://named.dk/': { body: '<p>Skriv til anna.berg@named.dk, max@named.dk, sales.team@named.dk eller info@named.dk</p>' },
    });
    await ensureAccount(db.sql, 'u1');
    const search = await createSearch(db.sql, 'u1', LOCAL, 10);
    const limiter = new RateLimiter(1);
    const d = {
      ...deps(adapterOf([{ name: 'Named', website: 'https://named.dk', source: 'test' }])),
      crawl: { fetch: named, limiter, robots: new RobotsCache({ fetch: named, limiter }) },
    };
    const runner = new Runner(d, { concurrency: 4, pollMs: 20 });
    runner.start();
    try {
      await waitFor(search.id, ['done', 'failed']);
    } finally {
      await runner.stop(5_000);
    }
    const emails = await db.sql`select address, first_name, last_name, title, confidence from emails where search_id = ${search.id} order by address`;
    expect(emails).toEqual([
      { address: 'anna.berg@named.dk', first_name: 'Anna', last_name: 'Berg', title: null, confidence: 80 },
      { address: 'info@named.dk', first_name: null, last_name: null, title: null, confidence: 60 },
      // A lone common first name names its owner by first name only.
      { address: 'max@named.dk', first_name: 'Max', last_name: null, title: null, confidence: 80 },
      { address: 'sales.team@named.dk', first_name: null, last_name: null, title: null, confidence: 60 },
    ]);
  });
});

describe('people the source names', () => {
  it('keeps the founders a launch post names as people, names their addresses and guesses the rest', async () => {
    const launch = fakeFetch({ 'https://burla.dev/': { body: '<p>Mail joe@burla.dev, kamran@burla.dev or hello@burla.dev</p>' } });
    const asked: string[][] = [];
    await ensureAccount(db.sql, 'u1');
    const search = await createSearch(db.sql, 'u1', LOCAL, 10);
    const limiter = new RateLimiter(1);
    const base = deps(
      adapterOf([
        {
          name: 'Burla',
          website: 'https://burla.dev',
          source: 'show_hn',
          people: [
            { firstName: 'Joe' },
            { firstName: 'param' },
            { firstName: 'Ada', lastName: 'Lovelace', title: 'CEO' },
            { firstName: 'Team' },
            { firstName: 'Burla' },
            { firstName: 'Joe' },
          ],
        },
      ]),
    );
    const d: PipelineDeps = {
      ...base,
      crawl: { fetch: launch, limiter, robots: new RobotsCache({ fetch: launch, limiter }) },
      verifier: {
        ...stubVerifier,
        probeDomain: async (domain: string, groups: Array<Array<{ address: string }>>) => {
          for (const g of groups) asked.push(g.map((c) => c.address));
          return { domain, mxHost: 'mx.test', catchAll: false, accepted: groups.map(() => null), results: [], reason: null };
        },
      } as unknown as Verifier,
    };
    const runner = new Runner(d, { concurrency: 4, pollMs: 20 });
    runner.start();
    try {
      await waitFor(search.id, ['done', 'failed']);
    } finally {
      await runner.stop(5_000);
    }
    const people = await db.sql`select first_name, last_name, title, seniority, source from people where search_id = ${search.id} order by first_name`;
    expect(people).toEqual([
      { first_name: 'Ada', last_name: 'Lovelace', title: 'CEO', seniority: 'founder', source: 'search' },
      { first_name: 'Joe', last_name: '', title: 'Founder', seniority: 'founder', source: 'search' },
      { first_name: 'Param', last_name: '', title: 'Founder', seniority: 'founder', source: 'search' },
    ]);
    const emails = await db.sql`
      select address, first_name, last_name, seniority, found_via, person_id is not null as linked from emails
      where search_id = ${search.id} order by address
    `;
    expect(emails).toEqual([
      { address: 'hello@burla.dev', first_name: null, last_name: null, seniority: null, found_via: 'page', linked: false },
      { address: 'joe@burla.dev', first_name: 'Joe', last_name: null, seniority: 'founder', found_via: 'page', linked: true },
      // No founder of that name and not a common first name: unnamed.
      { address: 'kamran@burla.dev', first_name: null, last_name: null, seniority: null, found_via: 'page', linked: false },
    ]);
    // joe@ belongs to Joe, so the domain builds first@: one address each for the founders without one.
    expect(asked.sort()).toEqual([['ada@burla.dev'], ['param@burla.dev']]);
  });

  it('reads the people a source names once each, capitalised, role words left out', () => {
    expect(sourcePeople({ name: 'Ernd', people: [{ firstName: 'Nikhil' }, { firstName: 'nikhil' }, { firstName: 'Hello' }] })).toEqual([
      { first_name: 'Nikhil', last_name: '', title: 'Founder', seniority: 'founder' },
    ]);
    expect(sourcePeople({ name: 'Paramount AI', people: [{ firstName: 'Param', lastName: 'van der berg', title: 'CTO' }] })).toEqual([
      { first_name: 'Param', last_name: 'van der Berg', title: 'CTO', seniority: 'executive' },
    ]);
  });
});

describe('fit after the crawl', () => {
  const ICP: CreateSearchRequest = { kind: 'icp', params: { description: 'Agencies run by their founders' } };

  /** Scores people.dk 80 and every other domain 20 in fit's second look, and finds nobody more in people pages. */
  function fitAi(scored: string[]): Ai {
    return {
      ready: async () => true,
      async structured(req) {
        const usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
        if (req.task !== 'fit') return { data: req.schema.parse({ people: [] }), model: 'fake', usage, costUsd: 0 };
        const domains = [...req.prompt.matchAll(/^\d+\. \[([^\]]+)\]/gm)].map((m) => m[1]!);
        scored.push(...domains);
        const scores = domains.map((domain, i) => ({ n: i + 1, domain, fit: domain === 'people.dk' ? 80 : 20, reason: domain === 'people.dk' ? 'Founder led agency' : '' }));
        return { data: req.schema.parse({ scores }), model: 'fake', usage, costUsd: 0 };
      },
    };
  }

  function recordingVerifier() {
    const asked: string[] = [];
    const verify = async (address: string) => {
      asked.push(address);
      return stubVerifier.verify(address);
    };
    return { asked, verifier: { ...stubVerifier, verify } as unknown as Verifier };
  }

  /** Runs the search's jobs until none is left queued or running. */
  async function drain(d: PipelineDeps, searchId: string, timeoutMs = 20_000) {
    const runner = new Runner(d, { concurrency: 4, pollMs: 20 });
    runner.start();
    try {
      const start = Date.now();
      for (;;) {
        const [busy] = await db.sql`select 1 from jobs where search_id = ${searchId} and status in ('queued', 'running') limit 1`;
        if (!busy) return;
        if (Date.now() - start > timeoutMs) throw new Error('jobs still queued');
        // Checks that wait for a colleague are woken when it settles; this only spares the test the fallback wait.
        await db.sql`update jobs set run_after = now() where search_id = ${searchId} and status = 'queued' and type = 'verify'`;
        await sleep(25);
      }
    } finally {
      await runner.stop(5_000);
    }
  }

  async function icpSearch(limit: number) {
    await ensureAccount(db.sql, 'u1');
    const search = await createSearch(db.sql, 'u1', { ...ICP, checkInboxes: false }, limit);
    await db.sql`update searches set plan = ${db.sql.json({ rejected: ['old.dk'] })} where id = ${search.id}`;
    return search.id;
  }

  function icpDeps(companies: FoundCompany[], verifier: Verifier, scored: string[] = []): PipelineDeps {
    const base = deps(adapterOf([]));
    return { ...base, adapters: { ...base.adapters, icp: adapterOf(companies) } as AdapterRegistry, verifier, ai: fitAi(scored), fitWaitMs: 0 };
  }

  it('never checks, probes or charges a company fit turns down after its crawl, and checks the one it keeps', async () => {
    const searchId = await icpSearch(10);
    const scored: string[] = [];
    const { asked, verifier } = recordingVerifier();
    const companies: FoundCompany[] = [
      { name: 'People', website: 'https://people.dk', source: 'brave', fit: 55 },
      { name: 'Beta', website: 'https://beta.dk', source: 'brave', fit: 70 },
      { name: 'No mail', website: 'https://nomail.dk', source: 'brave', fit: 45 },
    ];
    await drain(icpDeps(companies, verifier, scored), searchId);

    // nomail.dk had nobody to check: it was not scored again and keeps its first look.
    expect(scored.sort()).toEqual(['beta.dk', 'people.dk']);
    const rows = await db.sql`select domain, fit, fit_reason, fit_state from companies where search_id = ${searchId} order by domain`;
    expect(rows).toEqual([
      { domain: 'nomail.dk', fit: 45, fit_reason: null, fit_state: 'gate' },
      { domain: 'people.dk', fit: 80, fit_reason: 'Founder led agency', fit_state: 'kept' },
    ]);
    // Beta is gone with its addresses, never asked about, and remembered so no later round scores it again.
    expect(asked.some((a) => a.endsWith('@beta.dk'))).toBe(false);
    expect(asked).toContain('mette@people.dk');
    expect(await db.sql`select 1 from emails where address like '%@beta.dk'`).toHaveLength(0);
    const [search] = await db.sql<{ plan: { rejected: string[] }; companies_found: number; companies_crawled: number; emails_found: number }[]>`
      select plan, companies_found, companies_crawled, emails_found from searches where id = ${searchId}`;
    expect(search!.plan.rejected).toEqual(['old.dk', 'beta.dk']);
    expect(search).toMatchObject({ companies_found: 2, companies_crawled: 2, emails_found: 2 });
    // The kept company got its people job; the one turned down never did.
    expect(await db.sql`select 1 from jobs where search_id = ${searchId} and type = 'people'`).toHaveLength(1);
    // Only people.dk's fallback inbox came back valid and was charged, three of the allowance as a Sonar email.
    const [usage] = await db.sql<{ emails_verified: number }[]>`select emails_verified from usage where clerk_user_id = 'u1'`;
    expect(usage?.emails_verified).toBe(3);
  });

  it('finds on in the place of a company fit turned down, so the limit counts companies kept', async () => {
    const searchId = await icpSearch(1);
    const { verifier } = recordingVerifier();
    const companies: FoundCompany[] = [
      { name: 'Beta', website: 'https://beta.dk', source: 'brave' },
      { name: 'People', website: 'https://people.dk', source: 'brave' },
      { name: 'Alpha', website: 'https://alpha.dk', source: 'brave' },
    ];
    await drain(icpDeps(companies, verifier), searchId);
    expect(await db.sql`select domain from companies where search_id = ${searchId}`).toEqual([{ domain: 'people.dk' }]);
  });

  it('drops a check of a company still waiting for fit, and queues it again when fit keeps the company', async () => {
    const searchId = await icpSearch(10);
    await db.sql`delete from jobs where search_id = ${searchId}`;
    await db.sql`update searches set status = 'running' where id = ${searchId}`;
    const [company] = await db.sql<{ id: string }[]>`
      insert into companies (search_id, clerk_user_id, name, domain, website, source, crawl_status, fit_state)
      values (${searchId}, 'u1', 'People', 'people.dk', 'https://people.dk', 'brave', 'done', 'pending') returning id`;
    const [email] = await db.sql<{ id: string }[]>`
      insert into emails (company_id, search_id, clerk_user_id, address, kind, first_name, last_name, title, seniority)
      values (${company!.id}, ${searchId}, 'u1', 'mette@people.dk', 'personal', 'Mette', 'Hansen', 'CEO', 'founder') returning id`;
    const { asked, verifier } = recordingVerifier();
    const d = icpDeps([], verifier);
    const signal = new AbortController().signal;
    await runVerify(d, { id: '1', type: 'verify', payload: { emailId: email!.id }, searchId, attempts: 1, maxAttempts: 3 }, signal);
    expect(asked).toEqual([]);
    expect(await queuedChecks(db.sql, searchId)).toEqual({ queued: 1, capacity: 0 });
    await runFit(d, { id: '2', type: 'fit', payload: { searchId, companyIds: [company!.id] }, searchId, attempts: 1, maxAttempts: 3 }, signal);
    const jobs = await db.sql<{ payload: { emailId: string } }[]>`select payload from jobs where search_id = ${searchId} and type = 'verify' and status = 'queued'`;
    expect(jobs.map((j) => j.payload.emailId)).toEqual([email!.id]);
  });

  it('leaves the open inboxes of a company fit turns down unchecked when work of it was already queued', async () => {
    const searchId = await icpSearch(10);
    await db.sql`delete from jobs where search_id = ${searchId}`;
    await db.sql`update searches set status = 'running', check_inboxes = true where id = ${searchId}`;
    const [company] = await db.sql<{ id: string }[]>`
      insert into companies (search_id, clerk_user_id, name, domain, website, source, crawl_status, fit_state)
      values (${searchId}, 'u1', 'Beta', 'beta.dk', 'https://beta.dk', 'brave', 'done', 'pending') returning id`;
    const [email] = await db.sql<{ id: string }[]>`
      insert into emails (company_id, search_id, clerk_user_id, address, kind)
      values (${company!.id}, ${searchId}, 'u1', 'support@beta.dk', 'generic') returning id`;
    // A check queued at crawl time, before check_inboxes was switched on.
    await db.sql`insert into jobs (type, payload, search_id) values ('verify', ${db.sql.json({ emailId: email!.id })}, ${searchId})`;
    const { asked, verifier } = recordingVerifier();
    const d = icpDeps([], verifier);
    const signal = new AbortController().signal;
    await runFit(d, { id: '5', type: 'fit', payload: { searchId, companyIds: [company!.id] }, searchId, attempts: 1, maxAttempts: 3 }, signal);
    expect(await db.sql`select fit_state from companies where id = ${company!.id}`).toEqual([{ fit_state: 'kept' }]);
    expect(await db.sql`select skipped from emails where id = ${email!.id}`).toEqual([{ skipped: 'off_target' }]);
    await runVerify(d, { id: '6', type: 'verify', payload: { emailId: email!.id }, searchId, attempts: 1, maxAttempts: 3 }, signal);
    expect(asked).toEqual([]);
  });

  it('keeps a company unscored when Claude cannot be asked or the fit job gives up', async () => {
    const searchId = await icpSearch(10);
    await db.sql`delete from jobs where search_id = ${searchId}`;
    await db.sql`update searches set status = 'running' where id = ${searchId}`;
    const pending = async (domain: string) => {
      const [c] = await db.sql<{ id: string }[]>`
        insert into companies (search_id, clerk_user_id, name, domain, website, source, crawl_status, fit_state, fit)
        values (${searchId}, 'u1', ${domain}, ${domain}, ${`https://${domain}`}, 'brave', 'done', 'pending', 50) returning id`;
      await db.sql`insert into emails (company_id, search_id, clerk_user_id, address, kind) values (${c!.id}, ${searchId}, 'u1', ${`info@${domain}`}, 'generic')`;
      return c!.id;
    };
    const one = await pending('one.dk');
    const two = await pending('two.dk');
    const signal = new AbortController().signal;
    await runFit(deps(adapterOf([])), { id: '3', type: 'fit', payload: { searchId, companyIds: [one] }, searchId, attempts: 1, maxAttempts: 3 }, signal);
    await onFitGaveUp(deps(adapterOf([])), { id: '4', type: 'fit', payload: { searchId, companyIds: [two] }, searchId, attempts: 3, maxAttempts: 3 });
    const rows = await db.sql`select domain, fit, fit_state from companies where search_id = ${searchId} order by domain`;
    expect(rows).toEqual([
      { domain: 'one.dk', fit: 50, fit_state: 'kept' },
      { domain: 'two.dk', fit: 50, fit_state: 'kept' },
    ]);
    expect((await queuedChecks(db.sql, searchId)).queued).toBe(2);
  });

  it('reads the people pages with Claude only for companies fit keeps, after fit', async () => {
    const searchId = await icpSearch(10);
    const { verifier } = recordingVerifier();
    const calls: string[] = [];
    const ai: Ai = {
      ready: async () => true,
      async structured(req) {
        const usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
        if (req.task === 'fit') {
          const domains = [...req.prompt.matchAll(/^\d+\. \[([^\]]+)\]/gm)].map((m) => m[1]!);
          calls.push(...domains.map((d) => `fit ${d}`));
          const scores = domains.map((domain, i) => ({ n: i + 1, domain, fit: domain === 'founders.dk' ? 80 : 20, reason: domain === 'founders.dk' ? 'Founder led' : '' }));
          return { data: req.schema.parse({ scores }), model: 'fake', usage, costUsd: 0 };
        }
        const domain = /website is (\S+)\./.exec(req.prompt)?.[1] ?? '';
        calls.push(`people ${domain}`);
        const people = domain === 'founders.dk' ? [{ name: 'Mette Krogh Hansen', title: null, sourceUrl: 'https://founders.dk/team' }] : [];
        return { data: req.schema.parse({ people }), model: 'fake', usage, costUsd: 0 };
      },
    };
    const companies: FoundCompany[] = [
      { name: 'Founders', website: 'https://founders.dk', source: 'brave', fit: 60 },
      { name: 'Staff', website: 'https://staff.dk', source: 'brave', fit: 60 },
    ];
    await drain({ ...icpDeps(companies, verifier), ai }, searchId);
    // Both needed Claude's read; only the kept one got it, and only after fit.
    expect(calls.filter((c) => c.startsWith('people'))).toEqual(['people founders.dk']);
    expect(calls.indexOf('people founders.dk')).toBeGreaterThan(calls.indexOf('fit founders.dk'));
    const people = await db.sql`select first_name, last_name from people where search_id = ${searchId}`;
    expect(people).toEqual([{ first_name: 'Mette', last_name: 'Krogh Hansen' }]);
    // The address printed before Claude named her is hers now.
    const [mette] = await db.sql`select first_name, person_id is not null as linked from emails where address = 'mette@founders.dk'`;
    expect(mette).toEqual({ first_name: 'Mette', linked: true });
    const [company] = await db.sql`select fit_state, people_texts from companies where domain = 'founders.dk'`;
    expect(company).toEqual({ fit_state: 'kept', people_texts: null });
    expect(await db.sql`select 1 from domains where domain = 'founders.dk' and people_read_at is not null`).toHaveLength(1);
    expect(await db.sql`select first_name from domain_people where domain = 'founders.dk'`).toEqual([{ first_name: 'Mette' }]);
    expect(await db.sql`select 1 from jobs where search_id = ${searchId} and type = 'people'`).toHaveLength(1);
  });

  it('crawls a cached domain again for the people read a turned down company deferred, then serves it from the cache', async () => {
    const reads: string[] = [];
    const ai: Ai = {
      ready: async () => true,
      async structured(req) {
        const usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
        if (req.task === 'fit') {
          const domains = [...req.prompt.matchAll(/^\d+\. \[([^\]]+)\]/gm)].map((m) => m[1]!);
          return { data: req.schema.parse({ scores: domains.map((domain, i) => ({ n: i + 1, domain, fit: 20, reason: '' })) }), model: 'fake', usage, costUsd: 0 };
        }
        const domain = /website is (\S+)\./.exec(req.prompt)?.[1] ?? '';
        reads.push(domain);
        return { data: req.schema.parse({ people: [{ name: 'Mette Krogh Hansen', title: 'Founder', sourceUrl: 'https://prose.dk/team' }] }), model: 'fake', usage, costUsd: 0 };
      },
    };
    const { verifier } = recordingVerifier();
    const prose: FoundCompany[] = [{ name: 'Prose', website: 'https://prose.dk', source: 'brave', fit: 60 }];
    const icp = await icpSearch(10);
    await drain({ ...icpDeps(prose, verifier), ai }, icp);
    // Fit turned it down, so Claude never read it, and the domain is not settled.
    expect(reads).toEqual([]);
    expect(await db.sql`select 1 from domains where domain = 'prose.dk' and people_read_at is null`).toHaveLength(1);

    const local = async () => {
      sites.calls.length = 0;
      const search = await createSearch(db.sql, 'u1', LOCAL, 10);
      const runner = new Runner({ ...deps(adapterOf(prose)), ai }, { concurrency: 4, pollMs: 20 });
      runner.start();
      try {
        await waitFor(search.id, ['done', 'failed']);
      } finally {
        await runner.stop(5_000);
      }
      return search.id;
    };
    // The next search crawls it again despite the fresh cache, and Claude reads it now.
    const second = await local();
    expect(fetchedHosts().has('prose.dk')).toBe(true);
    expect(reads).toEqual(['prose.dk']);
    expect(await db.sql`select first_name from people where search_id = ${second}`).toEqual([{ first_name: 'Mette' }]);
    // Settled: the one after is served from the cache, with Claude's people, and asks no one.
    const third = await local();
    expect(fetchedHosts().has('prose.dk')).toBe(false);
    expect(reads).toEqual(['prose.dk']);
    expect(await db.sql`select first_name from people where search_id = ${third}`).toEqual([{ first_name: 'Mette' }]);
  });

  it('spends no Claude on a domain without mail, and checks its addresses for free', async () => {
    const searchId = await icpSearch(10);
    const scored: string[] = [];
    const { asked, verifier } = recordingVerifier();
    const companies: FoundCompany[] = [
      { name: 'People', website: 'https://people.dk', source: 'brave', fit: 60 },
      { name: 'Beta', website: 'https://beta.dk', source: 'brave', fit: 60 },
    ];
    const mx = async (domain: string) => (domain === 'beta.dk' ? { kind: 'none' as const } : { kind: 'ok' as const, hosts: ['mx.test'], implicit: false });
    await drain({ ...icpDeps(companies, verifier, scored), mx }, searchId);
    expect(scored).toEqual(['people.dk']);
    const rows = await db.sql`select domain, fit_state from companies where search_id = ${searchId} order by domain`;
    expect(rows).toEqual([
      { domain: 'beta.dk', fit_state: 'gate' },
      { domain: 'people.dk', fit_state: 'kept' },
    ]);
    // Its addresses go straight to their checks, which find no mail server and charge nothing.
    expect(asked.some((a) => a.endsWith('@beta.dk'))).toBe(true);
  });

  it('keeps a company when every fit call fails, never deleting what Claude did not score', async () => {
    const searchId = await icpSearch(10);
    await db.sql`delete from jobs where search_id = ${searchId}`;
    await db.sql`update searches set status = 'running' where id = ${searchId}`;
    const [c] = await db.sql<{ id: string }[]>`
      insert into companies (search_id, clerk_user_id, name, domain, website, source, crawl_status, fit_state, fit)
      values (${searchId}, 'u1', 'down.dk', 'down.dk', 'https://down.dk', 'brave', 'done', 'pending', 50) returning id`;
    await db.sql`insert into emails (company_id, search_id, clerk_user_id, address, kind) values (${c!.id}, ${searchId}, 'u1', 'info@down.dk', 'generic')`;
    const failing: Ai = {
      ready: async () => true,
      structured: async () => {
        throw new Error('openrouter 502');
      },
    };
    await runFit({ ...deps(adapterOf([])), ai: failing }, { id: '5', type: 'fit', payload: { searchId, companyIds: [c!.id] }, searchId, attempts: 1, maxAttempts: 3 }, new AbortController().signal);
    const rows = await db.sql`select domain, fit, fit_state from companies where search_id = ${searchId}`;
    expect(rows).toEqual([{ domain: 'down.dk', fit: 50, fit_state: 'kept' }]);
  }, 30_000);
});
