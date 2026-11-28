import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ToolCatchAllResponse,
  ToolDisposableResponse,
  ToolEmailAuthResponse,
  ToolExtractEmailsResponse,
  ToolFindEmailResponse,
  ToolMxLookupResponse,
  ToolVerifyEmailResponse,
} from '@nvoke/shared';
import { createTestDb, type TestDb } from '../../testing/db.js';
import { addressHash, domainHash } from '../../leads/suppression.js';
import type { CrawlResult } from '../../leads/crawl.js';
import type { DomainProbe, ProbeCandidate, VerifyResult } from '../../leads/verify/index.js';
import { ensureAccount } from '../../leads/quota.js';
import { createSearch } from '../../leads/repo.js';
import type { AuthDns } from '../../tools/email-auth.js';
import { toolsRoutes, type ToolsRoutesOptions, type ToolVerifier } from './tools.js';

let db: TestDb;

beforeAll(async () => {
  db = await createTestDb();
});

afterAll(async () => {
  await db.drop();
});

beforeEach(async () => {
  await db.sql`truncate suppressions, domains, email_checks, accounts cascade`;
});

const verdict = (address: string, reason: string, verification: VerifyResult['verification'] = 'valid'): VerifyResult => ({
  address,
  verification,
  reason,
  mxHost: 'mx.acme.dk',
});

const nodata = () => Object.assign(new Error('nodata'), { code: 'ENODATA' });

const authDns: AuthDns = {
  resolveMx: async (d) => {
    if (d === 'acme.dk') return [{ exchange: 'mx.acme.dk', priority: 10 }];
    if (d === 'gw.dk') return [{ exchange: 'eu-smtp-inbound-1.mimecast.com.', priority: 10 }, { exchange: 'eu-smtp-inbound-2.mimecast.com.', priority: 20 }];
    if (d === 'm365.dk') return [{ exchange: 'm365-dk.mail.protection.outlook.com', priority: 0 }];
    if (d === 'fresh-throwaway.dk') return [{ exchange: 'mx.mailinator.com', priority: 10 }];
    if (d === 'gmail.com') return [{ exchange: 'gmail-smtp-in.l.google.com', priority: 5 }];
    throw Object.assign(new Error('notfound'), { code: 'ENOTFOUND' });
  },
  resolve4: async () => [],
  resolve6: async () => [],
  resolveTxt: async (name) => {
    if (name === 'acme.dk') return [['v=spf1 include:_spf.mail.dk -all']];
    if (name === '_spf.mail.dk') return [['v=spf1 ip4:192.0.2.0/24 a mx -all']];
    if (name === '_dmarc.acme.dk') return [['v=DMARC1; p=reject; rua=mailto:d@acme.dk']];
    if (name === 'google._domainkey.acme.dk') return [['v=DKIM1; k=rsa; p=MIIB']];
    throw nodata();
  },
};

let ipCounter = 0;
const freshIp = () => `198.51.100.${++ipCounter}`;

const noProbe = async (domain: string): Promise<DomainProbe> => ({ domain, mxHost: 'mx.acme.dk', catchAll: null, accepted: [], results: [], reason: 'mx_only' });
const lite: ToolVerifier = { verify: async (a: string) => verdict(a, 'mx_only', 'unknown'), probeDomain: noProbe };
const full = (verify: ToolVerifier['verify'], probeDomain: ToolVerifier['probeDomain'] = noProbe): ToolVerifier => ({ verify, probeDomain });

async function makeApp(over: Partial<ToolsRoutesOptions> = {}): Promise<FastifyInstance> {
  const app = Fastify({ trustProxy: ['loopback', 'uniquelocal'] });
  await app.register(toolsRoutes, {
    prefix: '/v1/tools',
    getSql: () => db.sql,
    verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted')), lite },
    crawl: async () => ({ status: 'done', emails: [], pages: [], texts: [], people: [], peopleTexts: [] }),
    authDns,
    turnstile: null,
    ...over,
  });
  await app.ready();
  return app;
}

const post = (app: FastifyInstance, path: string, payload: object, ip = freshIp()) =>
  app.inject({ method: 'POST', url: `/v1/tools/${path}`, payload, headers: { 'x-forwarded-for': `10.9.9.9, ${ip}` } });

describe('POST /v1/tools/verify-email', () => {
  it('probes the mailbox while the daily probe budget lasts, then answers from DNS', async () => {
    const app = await makeApp({ limits: { probesPerDay: 1 } });
    const first = await post(app, 'verify-email', { email: 'Jane@Acme.dk' });
    expect(first.statusCode).toBe(200);
    expect(ToolVerifyEmailResponse.parse(first.json())).toEqual({
      email: 'jane@acme.dk',
      verification: 'valid',
      reason: 'rcpt_accepted',
      mxHost: 'mx.acme.dk',
      depth: 'mailbox',
    });
    const second = await post(app, 'verify-email', { email: 'bob@acme.dk' });
    expect(second.json()).toMatchObject({ verification: 'unknown', depth: 'domain' });
    await app.close();
  });

  it('marks a paced probe as a domain only answer', async () => {
    const app = await makeApp({ verifier: { full: full(async (a) => verdict(a, 'smtp_paced', 'unknown')), lite } });
    expect((await post(app, 'verify-email', { email: 'jane@acme.dk' })).json()).toMatchObject({ depth: 'domain' });
    await app.close();
  });

  it('never probes an opted-out address', async () => {
    await db.sql`insert into suppressions (hash, kind, source) values (${addressHash('jane@acme.dk')}, 'address', 'opt_out_page')`;
    const probe = vi.fn(async (a: string) => verdict(a, 'rcpt_accepted'));
    const app = await makeApp({ verifier: { full: full(probe), lite } });
    expect((await post(app, 'verify-email', { email: 'jane@acme.dk' })).json()).toMatchObject({ depth: 'domain' });
    expect(probe).not.toHaveBeenCalled();
    await app.close();
  });

  it('answers a malformed address as invalid without a check', async () => {
    const app = await makeApp();
    expect((await post(app, 'verify-email', { email: 'not an email' })).json()).toMatchObject({ verification: 'invalid', reason: 'syntax' });
    await app.close();
  });

  it('limits per IP and per day', async () => {
    const app = await makeApp({ limits: { verifyPerIp: { max: 2, windowMs: 60_000 }, verifyPerDay: 3 } });
    const ip = freshIp();
    expect((await post(app, 'verify-email', { email: 'a@acme.dk' }, ip)).statusCode).toBe(200);
    expect((await post(app, 'verify-email', { email: 'b@acme.dk' }, ip)).statusCode).toBe(200);
    const limited = await post(app, 'verify-email', { email: 'c@acme.dk' }, ip);
    expect(limited.statusCode).toBe(429);
    expect(limited.json()).toEqual({ error: 'rate_limited' });
    expect((await post(app, 'verify-email', { email: 'd@acme.dk' })).statusCode).toBe(200);
    expect((await post(app, 'verify-email', { email: 'e@acme.dk' })).json()).toEqual({ error: 'busy' });
    await app.close();
  });

  it('requires a passing Turnstile token when configured', async () => {
    const app = await makeApp({ turnstile: async (token) => token === 'ok' });
    expect((await post(app, 'verify-email', { email: 'a@acme.dk' })).statusCode).toBe(403);
    expect((await post(app, 'verify-email', { email: 'a@acme.dk', turnstileToken: 'nope' })).json()).toEqual({ error: 'captcha_failed' });
    expect((await post(app, 'verify-email', { email: 'a@acme.dk', turnstileToken: 'ok' })).statusCode).toBe(200);
    await app.close();
  });
});

describe('POST /v1/tools/extract-emails', () => {
  const crawled: CrawlResult = {
    status: 'done',
    pages: [],
    texts: [],
    people: [],
    peopleTexts: [],
    emails: [
      { address: 'info@acme.dk', kind: 'generic', via: 'mailto', sourceUrl: 'https://acme.dk/contact' },
      { address: 'jane@acme.dk', kind: 'personal', via: 'mailto', sourceUrl: 'https://acme.dk/team' },
      { address: 'sales@acme.dk', kind: 'generic', via: 'text', sourceUrl: 'https://acme.dk/' },
    ],
  };

  it('shows generic addresses, counts people, drops opted-out addresses and fills the shared cache', async () => {
    await db.sql`insert into suppressions (hash, kind, source) values (${addressHash('sales@acme.dk')}, 'address', 'opt_out_page')`;
    const crawl = vi.fn(async () => crawled);
    const app = await makeApp({ crawl });
    const res = await post(app, 'extract-emails', { domain: 'https://www.Acme.dk/about' });
    expect(res.statusCode).toBe(200);
    expect(ToolExtractEmailsResponse.parse(res.json())).toEqual({
      domain: 'acme.dk',
      status: 'done',
      emails: [{ address: 'info@acme.dk', sourceUrl: 'https://acme.dk/contact' }],
      hiddenPersonal: 1,
      cached: false,
    });
    expect(crawl).toHaveBeenCalledWith('https://acme.dk/', 'acme.dk', expect.any(AbortSignal));
    expect(await db.sql`select domain, has_personal from domains`).toEqual([{ domain: 'acme.dk', has_personal: true }]);
    expect(await db.sql`select address from domain_emails`).toEqual([{ address: 'info@acme.dk' }]);
    await app.close();
  });

  it('answers from the shared cache without crawling', async () => {
    await db.sql`insert into domains (domain, crawl_status, crawled_at, has_personal, recheck_at) values ('acme.dk', 'done', now(), false, now() + interval '30 days')`;
    await db.sql`insert into domain_emails (domain, address, source_url) values ('acme.dk', 'info@acme.dk', null)`;
    const crawl = vi.fn(async () => crawled);
    const app = await makeApp({ crawl });
    expect((await post(app, 'extract-emails', { domain: 'acme.dk' })).json()).toMatchObject({
      status: 'done',
      emails: [{ address: 'info@acme.dk', sourceUrl: null }],
      cached: true,
    });
    expect(crawl).not.toHaveBeenCalled();
    await app.close();
  });

  it('does not crawl an opted-out domain', async () => {
    await db.sql`insert into suppressions (hash, kind, source) values (${domainHash('acme.dk')}, 'domain', 'opt_out_page')`;
    const crawl = vi.fn(async () => crawled);
    const app = await makeApp({ crawl });
    expect((await post(app, 'extract-emails', { domain: 'shop.acme.dk' })).json()).toMatchObject({ status: 'opted_out', emails: [] });
    expect(crawl).not.toHaveBeenCalled();
    await app.close();
  });

  it('refuses webmail and non domains', async () => {
    const app = await makeApp();
    expect((await post(app, 'extract-emails', { domain: 'gmail.com' })).statusCode).toBe(400);
    expect((await post(app, 'extract-emails', { domain: 'localhost' })).statusCode).toBe(400);
    expect((await post(app, 'extract-emails', { domain: '10.0.0.1' })).statusCode).toBe(400);
    await app.close();
  });

  it('answers failed when the crawl throws, and caps crawls a day', async () => {
    const app = await makeApp({ crawl: async () => Promise.reject(new Error('timeout')), limits: { extractPerDay: 1 } });
    expect((await post(app, 'extract-emails', { domain: 'acme.dk' })).json()).toMatchObject({ status: 'failed' });
    expect((await post(app, 'extract-emails', { domain: 'other.dk' })).json()).toEqual({ error: 'busy' });
    await app.close();
  });
});

describe('POST /v1/tools/email-auth', () => {
  it('grades MX, SPF, DMARC and DKIM', async () => {
    const app = await makeApp();
    const res = await post(app, 'email-auth', { domain: 'acme.dk' });
    expect(res.statusCode).toBe(200);
    const body = ToolEmailAuthResponse.parse(res.json());
    expect(body.mx).toEqual({ grade: 'pass', hosts: ['mx.acme.dk'], notes: [] });
    expect(body.spf).toMatchObject({ grade: 'pass', all: '-all', lookups: 3 });
    expect(body.dmarc).toMatchObject({ grade: 'pass', policy: 'reject' });
    expect(body.dkim).toMatchObject({ grade: 'pass', selectors: ['google'] });
    await app.close();
  });

  it('fails a domain with nothing set up', async () => {
    const app = await makeApp();
    const body = ToolEmailAuthResponse.parse((await post(app, 'email-auth', { domain: 'empty.dk' })).json());
    expect([body.mx.grade, body.spf.grade, body.dmarc.grade, body.dkim.grade]).toEqual(['fail', 'fail', 'fail', 'warn']);
    await app.close();
  });
});

/** Uses up a daily probe budget of one with a verifier check. */
async function spendProbes(app: FastifyInstance) {
  expect((await post(app, 'verify-email', { email: 'spend@acme.dk' })).json()).toMatchObject({ depth: 'mailbox' });
}

/** A probe that accepts `accepted` (when asked) and refuses every other candidate. */
function probeFake(opts: { accepted?: string; catchAll?: boolean; reason?: string | null } = {}) {
  return vi.fn(async (domain: string, groups: ProbeCandidate[][], _o?: { maxRcpt?: number }): Promise<DomainProbe> => {
    const asked = groups.flat();
    if (opts.catchAll) return { domain, mxHost: 'mx.acme.dk', catchAll: true, accepted: [null], results: [], reason: 'accepts_any_recipient' };
    if (opts.reason !== undefined) return { domain, mxHost: 'mx.acme.dk', catchAll: null, accepted: [null], results: [], reason: opts.reason };
    const results: VerifyResult[] = [];
    for (const c of asked) {
      if (c.address === opts.accepted) {
        results.push(verdict(c.address, 'rcpt_accepted'));
        break;
      }
      results.push(verdict(c.address, 'rcpt_rejected_550', 'invalid'));
    }
    const hit = results.find((r) => r.verification === 'valid')?.address ?? null;
    return { domain, mxHost: 'mx.acme.dk', catchAll: false, accepted: [hit], results, reason: null };
  });
}

/** A search that found Mette Hansen at acme.dk with an address her page printed. */
async function seedKnownPerson(address: string, first: string, last: string) {
  await ensureAccount(db.sql, 'u1');
  const search = await createSearch(db.sql, 'u1', { kind: 'local', params: { niche: 'agencies', location: 'Aarhus' } }, 10);
  const [company] = await db.sql<{ id: string }[]>`
    insert into companies (search_id, clerk_user_id, name, domain, website, source)
    values (${search.id}, 'u1', 'Acme', 'acme.dk', 'https://acme.dk/', 'test') returning id
  `;
  const [person] = await db.sql<{ id: string }[]>`
    insert into people (company_id, search_id, first_name, last_name, source)
    values (${company!.id}, ${search.id}, ${first}, ${last}, 'page') returning id
  `;
  await db.sql`
    insert into emails (company_id, search_id, clerk_user_id, address, kind, person_id, first_name, last_name, found_via, verification)
    values (${company!.id}, ${search.id}, 'u1', ${address}, 'personal', ${person!.id}, ${first}, ${last}, 'page', 'valid')
  `;
}

describe('POST /v1/tools/find-email', () => {
  const ask = { firstName: 'Anna', lastName: 'Berg', domain: 'https://www.acme.dk/team' };

  it('confirms the common formats in order without a known format', async () => {
    const probeDomain = probeFake({ accepted: 'anna.berg@acme.dk' });
    const app = await makeApp({ verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted'), probeDomain), lite } });
    const res = await post(app, 'find-email', ask);
    expect(res.statusCode).toBe(200);
    expect(ToolFindEmailResponse.parse(res.json())).toEqual({
      domain: 'acme.dk',
      firstName: 'Anna',
      lastName: 'Berg',
      status: 'found',
      email: 'anna.berg@acme.dk',
      pattern: 'first.last',
      patternSource: 'common',
      rejected: 0,
      reason: 'rcpt_accepted',
      mxHost: 'mx.acme.dk',
      depth: 'mailbox',
    });
    const [, groups, o] = probeDomain.mock.calls[0]!;
    expect(groups[0]!.map((c) => c.address).slice(0, 2)).toEqual(['anna@acme.dk', 'anna.berg@acme.dk']);
    expect(o).toEqual({ maxRcpt: 6 });
    await app.close();
  });

  it('ranks by the format learned at the domain', async () => {
    await seedKnownPerson('mhansen@acme.dk', 'Mette', 'Hansen');
    const probeDomain = probeFake({ accepted: 'aberg@acme.dk' });
    const app = await makeApp({ verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted'), probeDomain), lite } });
    expect((await post(app, 'find-email', ask)).json()).toMatchObject({ status: 'found', email: 'aberg@acme.dk', pattern: 'flast', patternSource: 'domain' });
    const [, groups, o] = probeDomain.mock.calls[0]!;
    expect(groups[0]![0]!.address).toBe('aberg@acme.dk');
    expect(o).toEqual({ maxRcpt: 3 });
    await app.close();
  });

  it('hands back the best guess on a catch-all domain, and says so', async () => {
    const app = await makeApp({ verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted'), probeFake({ catchAll: true })), lite } });
    expect((await post(app, 'find-email', ask)).json()).toMatchObject({ status: 'catch_all', email: 'anna@acme.dk', depth: 'mailbox' });
    await app.close();
  });

  it('says not found when the server refuses every likely address', async () => {
    const app = await makeApp({ verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted'), probeFake()), lite } });
    expect((await post(app, 'find-email', ask)).json()).toMatchObject({ status: 'not_found', email: null, rejected: 5 });
    await app.close();
  });

  it('answers the ranked guess unconfirmed once the probe budget is gone', async () => {
    const probeDomain = probeFake({ accepted: 'anna.berg@acme.dk' });
    const app = await makeApp({ limits: { probesPerDay: 1 }, verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted'), probeDomain), lite } });
    await spendProbes(app);
    expect((await post(app, 'find-email', ask)).json()).toMatchObject({ status: 'unconfirmed', email: 'anna@acme.dk', depth: 'domain' });
    expect(probeDomain).not.toHaveBeenCalled();
    await app.close();
  });

  it('uses a cached answer without probing', async () => {
    const cachedLite: ToolVerifier = {
      verify: async (a) => (a === 'anna.berg@acme.dk' ? verdict(a, 'rcpt_accepted') : verdict(a, 'mx_only', 'unknown')),
      probeDomain: noProbe,
    };
    const app = await makeApp({ limits: { probesPerDay: 1 }, verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted')), lite: cachedLite } });
    await spendProbes(app);
    expect((await post(app, 'find-email', ask)).json()).toMatchObject({ status: 'found', email: 'anna.berg@acme.dk' });
    await app.close();
  });

  it('says no mail for a domain without a mail server', async () => {
    const app = await makeApp({ verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted'), probeFake({ reason: 'no_mx' })), lite } });
    expect((await post(app, 'find-email', ask)).json()).toMatchObject({ status: 'no_mail', email: null });
    await app.close();
  });

  it('respects opt-outs of the domain and of the address', async () => {
    const probeDomain = probeFake({ accepted: 'anna@acme.dk' });
    const app = await makeApp({ verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted'), probeDomain), lite } });
    await db.sql`insert into suppressions (hash, kind, source) values (${addressHash('anna@acme.dk')}, 'address', 'opt_out_page')`;
    const res = (await post(app, 'find-email', ask)).json();
    expect(res.email).not.toBe('anna@acme.dk');
    expect(probeDomain.mock.calls[0]![1][0]!.map((c) => c.address)).not.toContain('anna@acme.dk');
    await db.sql`insert into suppressions (hash, kind, source) values (${domainHash('acme.dk')}, 'domain', 'opt_out_page')`;
    expect((await post(app, 'find-email', ask)).json()).toMatchObject({ status: 'opted_out', email: null });
    expect(probeDomain).toHaveBeenCalledTimes(1);
    await app.close();
  });

  it('refuses webmail domains and needs Turnstile when configured', async () => {
    const app = await makeApp({ turnstile: async (token) => token === 'ok' });
    expect((await post(app, 'find-email', { ...ask, domain: 'gmail.com' })).statusCode).toBe(400);
    expect((await post(app, 'find-email', ask)).json()).toEqual({ error: 'captcha_failed' });
    expect((await post(app, 'find-email', { ...ask, turnstileToken: 'ok' })).statusCode).toBe(200);
    await app.close();
  });

  it('limits per IP and per day', async () => {
    const app = await makeApp({ limits: { findPerIp: { max: 1, windowMs: 60_000 }, findPerDay: 2 } });
    const ip = freshIp();
    expect((await post(app, 'find-email', ask, ip)).statusCode).toBe(200);
    expect((await post(app, 'find-email', ask, ip)).json()).toEqual({ error: 'rate_limited' });
    expect((await post(app, 'find-email', ask)).statusCode).toBe(200);
    expect((await post(app, 'find-email', ask)).json()).toEqual({ error: 'busy' });
    await app.close();
  });
});

describe('POST /v1/tools/catch-all', () => {
  it('asks about a made up address only, and remembers the answer', async () => {
    const probeDomain = probeFake({ catchAll: true });
    const app = await makeApp({ verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted'), probeDomain), lite } });
    const res = await post(app, 'catch-all', { domain: 'acme.dk' });
    expect(ToolCatchAllResponse.parse(res.json())).toMatchObject({ domain: 'acme.dk', status: 'catch_all', depth: 'mailbox', cached: false });
    const [, groups, o] = probeDomain.mock.calls[0]!;
    expect(groups[0]![0]!.address).toMatch(/^nvoke-[0-9a-f]{12}-nx@acme\.dk$/);
    expect(o).toEqual({ maxRcpt: 1 });
    expect((await post(app, 'catch-all', { domain: 'acme.dk' })).json()).toMatchObject({ status: 'catch_all', cached: true });
    expect(probeDomain).toHaveBeenCalledTimes(1);
    await app.close();
  });

  it('says not catch-all when the server refuses the made up address', async () => {
    const app = await makeApp({ verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted'), probeFake()), lite } });
    expect((await post(app, 'catch-all', { domain: 'acme.dk' })).json()).toMatchObject({ status: 'not_catch_all' });
    await app.close();
  });

  it('answers from DNS once the probe budget is gone, and skips opted-out domains', async () => {
    const probeDomain = probeFake({ catchAll: true });
    const app = await makeApp({ limits: { probesPerDay: 1 }, verifier: { full: full(async (a) => verdict(a, 'rcpt_accepted'), probeDomain), lite } });
    await spendProbes(app);
    expect((await post(app, 'catch-all', { domain: 'acme.dk' })).json()).toMatchObject({ status: 'unknown', depth: 'domain' });
    await db.sql`insert into suppressions (hash, kind, source) values (${domainHash('other.dk')}, 'domain', 'opt_out_page')`;
    expect((await post(app, 'catch-all', { domain: 'other.dk' })).json()).toMatchObject({ status: 'opted_out' });
    expect(probeDomain).not.toHaveBeenCalled();
    await app.close();
  });
});

describe('POST /v1/tools/mx-lookup', () => {
  it('lists the records and names the provider', async () => {
    const app = await makeApp();
    expect(ToolMxLookupResponse.parse((await post(app, 'mx-lookup', { domain: 'm365.dk' })).json())).toEqual({
      domain: 'm365.dk',
      status: 'ok',
      records: [{ host: 'm365-dk.mail.protection.outlook.com', priority: 0 }],
      provider: { name: 'Microsoft 365', kind: 'mailbox' },
    });
    expect((await post(app, 'mx-lookup', { domain: 'gw.dk' })).json()).toMatchObject({
      records: [
        { host: 'eu-smtp-inbound-1.mimecast.com', priority: 10 },
        { host: 'eu-smtp-inbound-2.mimecast.com', priority: 20 },
      ],
      provider: { name: 'Mimecast', kind: 'gateway' },
    });
    expect((await post(app, 'mx-lookup', { domain: 'acme.dk' })).json()).toMatchObject({ provider: { name: 'Self hosted', kind: 'self_hosted' } });
    expect((await post(app, 'mx-lookup', { domain: 'nothing.dk' })).json()).toMatchObject({ status: 'none', records: [] });
    await app.close();
  });
});

describe('POST /v1/tools/disposable', () => {
  it('flags listed domains, listed mail servers, free providers and business domains', async () => {
    const app = await makeApp();
    const check = async (input: string) => ToolDisposableResponse.parse((await post(app, 'disposable', { input })).json());
    expect(await check('someone@mailinator.com')).toMatchObject({ domain: 'mailinator.com', verdict: 'disposable', listed: 'domain' });
    expect(await check('fresh-throwaway.dk')).toMatchObject({ verdict: 'disposable', listed: 'mx' });
    expect(await check('jane@acme.dk')).toMatchObject({ verdict: 'business', listed: null, mx: { status: 'ok', hosts: ['mx.acme.dk'] } });
    expect(await check('jane@gmail.com')).toMatchObject({ verdict: 'free' });
    expect(await check('jane@gmial.com')).toMatchObject({ verdict: 'typo' });
    expect(await check('nothing.dk')).toMatchObject({ verdict: 'no_mail' });
    expect(await check('not a thing')).toMatchObject({ verdict: 'invalid' });
    await app.close();
  });
});
