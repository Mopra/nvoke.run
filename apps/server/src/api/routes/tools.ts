// Public free tools (docs/spec/free-tools.md), shown on nvoke.run/tools.
// No sign-in, so every route is limited per client IP, and the two that
// touch other people's servers have a daily cap and optional Turnstile.
//
// The verifier shares port 25 with the worker. Hostinger cuts the VPS off
// past about 5 SMTP connections a minute, so the tools get their own small
// share (TOOLS_SMTP_PROBES_PER_MINUTE, taken off the worker's budget) and a
// daily probe cap. Past either, the answer comes from syntax and DNS only
// (`depth: domain`). Results go through the shared 7 day email_checks cache.
//
// The extractor reads one domain with the pipeline's crawler (robots.txt on
// every hop, opt-outs honored), answers from the shared crawl cache when it
// can, and shows anonymous users only generic role addresses.
//
// The email finder and the catch-all checker probe SMTP too, through the
// same verifier and the same daily probe budget as the verifier. The MX
// lookup and the disposable checker read DNS only.

import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import type { Sql } from 'postgres';
import {
  ToolCatchAllRequest,
  ToolDisposableRequest,
  ToolEmailAuthRequest,
  ToolExtractEmailsRequest,
  ToolFindEmailRequest,
  ToolMxLookupRequest,
  ToolVerifyEmailRequest,
  type ToolCatchAllResponse,
  type ToolDisposableResponse,
  type ToolEmailAuthResponse,
  type ToolExtractEmailsResponse,
  type ToolFindEmailResponse,
  type ToolMxLookupResponse,
  type ToolVerifyEmailResponse,
} from '@nvoke/shared';
import { checkEmailAuth, type AuthDns } from '../../tools/email-auth.js';
import { CatchAllMemory, catchAllOutcome, catchAllProbeGroups } from '../../tools/catch-all.js';
import { checkDisposable } from '../../tools/disposable.js';
import { DOMAIN_ONLY, FINDER_MAX_RCPT, GATE_REASONS, finderCandidates, finderOutcome, knownPattern } from '../../tools/finder.js';
import { mxLookup } from '../../tools/mx-lookup.js';
import type { TurnstileCheck } from '../../tools/turnstile.js';
import { fixedWindowLimiter } from '../../privacy/rate-limit.js';
import { cachedCrawl, isCacheable, recordCrawl } from '../../leads/domain-cache.js';
import { isWebmailDomain, normalizeDomain } from '../../leads/domain.js';
import { normalizeEmail } from '../../leads/extract.js';
import { isAddressSuppressed, isDomainSuppressed, suppressedAddresses } from '../../leads/suppression.js';
import type { CrawlResult } from '../../leads/crawl.js';
import type { DomainProbe, ProbeCandidate, VerifyResult } from '../../leads/verify/index.js';
import { createToolsDeps } from '../../tools/deps.js';
import type { RouteContext } from './context.js';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

export interface ToolLimits {
  verifyPerIp: { max: number; windowMs: number };
  extractPerIp: { max: number; windowMs: number };
  authPerIp: { max: number; windowMs: number };
  findPerIp: { max: number; windowMs: number };
  catchAllPerIp: { max: number; windowMs: number };
  /** The MX lookup and the disposable checker together: DNS only. */
  dnsPerIp: { max: number; windowMs: number };
  /** Verifier requests a day, all clients together. */
  verifyPerDay: number;
  /** Finder requests a day, all clients together. */
  findPerDay: number;
  /** Catch-all checks a day, all clients together; remembered answers do not count. */
  catchAllPerDay: number;
  /**
   * SMTP sessions a day for the verifier, the finder and the catch-all
   * checker together. Past it they answer from the cache and DNS.
   */
  probesPerDay: number;
  /** Fresh crawls a day; cache hits do not count. */
  extractPerDay: number;
  /** Crawls running at once. */
  extractConcurrent: number;
}

export const DEFAULT_TOOL_LIMITS: ToolLimits = {
  verifyPerIp: { max: 10, windowMs: HOUR },
  extractPerIp: { max: 5, windowMs: HOUR },
  authPerIp: { max: 30, windowMs: HOUR },
  findPerIp: { max: 10, windowMs: HOUR },
  catchAllPerIp: { max: 10, windowMs: HOUR },
  dnsPerIp: { max: 30, windowMs: HOUR },
  verifyPerDay: 1_000,
  findPerDay: 500,
  catchAllPerDay: 500,
  probesPerDay: 300,
  extractPerDay: 300,
  extractConcurrent: 3,
};

/** Hard stop for one public crawl, inside the site's patience. */
export const EXTRACT_TIMEOUT_MS = 25_000;

export interface ToolsRoutesOptions {
  /** Lazily returns the pool, so the API boots without a database. */
  getSql: () => Sql;
  /** `full` may probe SMTP (within its own per minute share); `lite` stops at DNS. */
  verifier: { full: ToolVerifier; lite: ToolVerifier };
  /** Crawls one site for the extractor; production guards it to public addresses. */
  crawl: (website: string, domain: string, signal: AbortSignal) => Promise<CrawlResult>;
  authDns?: AuthDns;
  /** Null switches Turnstile off. */
  turnstile: TurnstileCheck | null;
  limits?: Partial<ToolLimits>;
  now?: () => Date;
}

/** The parts of the Verifier the tools use. */
export interface ToolVerifier {
  verify(address: string): Promise<VerifyResult>;
  probeDomain(domain: string, groups: ProbeCandidate[][], opts?: { maxRcpt?: number }): Promise<DomainProbe>;
}

export const toolsRoutes: FastifyPluginAsync<ToolsRoutesOptions> = async (app, opts) => {
  const limits = { ...DEFAULT_TOOL_LIMITS, ...opts.limits };
  const now = opts.now ?? (() => new Date());
  const perIp = {
    verify: fixedWindowLimiter(limits.verifyPerIp.max, limits.verifyPerIp.windowMs),
    extract: fixedWindowLimiter(limits.extractPerIp.max, limits.extractPerIp.windowMs),
    auth: fixedWindowLimiter(limits.authPerIp.max, limits.authPerIp.windowMs),
    find: fixedWindowLimiter(limits.findPerIp.max, limits.findPerIp.windowMs),
    catchAll: fixedWindowLimiter(limits.catchAllPerIp.max, limits.catchAllPerIp.windowMs),
    dns: fixedWindowLimiter(limits.dnsPerIp.max, limits.dnsPerIp.windowMs),
  };
  const daily = {
    verify: fixedWindowLimiter(limits.verifyPerDay, DAY),
    find: fixedWindowLimiter(limits.findPerDay, DAY),
    catchAll: fixedWindowLimiter(limits.catchAllPerDay, DAY),
    probes: fixedWindowLimiter(limits.probesPerDay, DAY),
    extract: fixedWindowLimiter(limits.extractPerDay, DAY),
  };
  let crawling = 0;
  const catchAllMemory = new CatchAllMemory(() => now().getTime());

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof Error && err.message === 'DATABASE_URL is not set') {
      return reply.code(503).send({ error: 'database_unavailable' });
    }
    req.log.error({ err }, 'tools route failed');
    const status = typeof (err as { statusCode?: unknown }).statusCode === 'number' ? (err as { statusCode: number }).statusCode : 500;
    return reply.code(status).send({ error: status >= 500 ? 'internal_error' : 'invalid_request' });
  });

  const human = async (token: string | undefined, ip: string) => !opts.turnstile || (await opts.turnstile(token, ip));

  app.post('/verify-email', async (req, reply): Promise<ToolVerifyEmailResponse | void> => {
    if (!perIp.verify.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const parsed = ToolVerifyEmailRequest.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', details: parsed.error.issues });
    if (!(await human(parsed.data.turnstileToken, req.ip))) return reply.code(403).send({ error: 'captcha_failed' });

    const address = normalizeEmail(parsed.data.email);
    if (!address) {
      return { email: parsed.data.email.toLowerCase(), verification: 'invalid', reason: 'syntax', mxHost: null, depth: 'mailbox' };
    }
    if (!daily.verify.take('all')) return reply.code(429).send({ error: 'busy' });

    // An opted-out address is never probed: DNS says enough.
    const mayProbe = !(await isAddressSuppressed(opts.getSql(), address)) && daily.probes.take('all');
    const result = await (mayProbe ? opts.verifier.full : opts.verifier.lite).verify(address);
    return {
      email: result.address,
      verification: result.verification,
      reason: result.reason,
      mxHost: result.mxHost,
      depth: DOMAIN_ONLY.has(result.reason) ? 'domain' : 'mailbox',
    };
  });

  app.post('/extract-emails', async (req, reply): Promise<ToolExtractEmailsResponse | void> => {
    if (!perIp.extract.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const parsed = ToolExtractEmailsRequest.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', details: parsed.error.issues });
    const domain = normalizeDomain(parsed.data.domain.toLowerCase());
    // A webmail provider's site lists nobody's business address.
    if (!domain || isWebmailDomain(domain)) return reply.code(400).send({ error: 'invalid_request' });
    if (!(await human(parsed.data.turnstileToken, req.ip))) return reply.code(403).send({ error: 'captcha_failed' });

    const sql = opts.getSql();
    const empty = { domain, emails: [], hiddenPersonal: 0, cached: false };
    if (await isDomainSuppressed(sql, domain)) return { ...empty, status: 'opted_out' };

    const hit = await cachedCrawl(sql, domain, now());
    if (hit) {
      const blocked = await suppressedAddresses(sql, hit.emails.map((e) => e.address));
      return { ...empty, status: hit.crawlStatus, emails: hit.emails.filter((e) => !blocked.has(e.address)), cached: true };
    }

    if (crawling >= limits.extractConcurrent || !daily.extract.take('all')) return reply.code(429).send({ error: 'busy' });
    crawling++;
    let result: CrawlResult;
    try {
      result = await opts.crawl(`https://${domain}/`, domain, AbortSignal.timeout(EXTRACT_TIMEOUT_MS));
    } catch (err) {
      req.log.info({ err, domain }, 'tools: crawl failed');
      return { ...empty, status: 'failed' };
    } finally {
      crawling--;
    }

    const blocked = await suppressedAddresses(sql, result.emails.map((e) => e.address));
    const found = result.emails.filter((e) => !blocked.has(e.address));
    const generic = found.filter((e) => isCacheable(e, domain)).map((e) => ({ address: e.address, sourceUrl: e.sourceUrl }));
    const hiddenPersonal = found.length - generic.length;
    // Same cache the pipeline fills, so the next search of this domain is free.
    await sql
      .begin((tx) => recordCrawl(tx, domain, { status: result.status, hasPersonal: hiddenPersonal > 0, generic, texts: result.texts }, now()))
      .catch((err: unknown) => req.log.warn({ err, domain }, 'tools: crawl cache write failed'));
    return { ...empty, status: result.status, emails: generic, hiddenPersonal };
  });

  app.post('/email-auth', async (req, reply): Promise<ToolEmailAuthResponse | void> => {
    if (!perIp.auth.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const parsed = ToolEmailAuthRequest.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', details: parsed.error.issues });
    const domain = normalizeDomain(parsed.data.domain.toLowerCase());
    if (!domain) return reply.code(400).send({ error: 'invalid_request' });
    return checkEmailAuth(domain, opts.authDns);
  });

  app.post('/find-email', async (req, reply): Promise<ToolFindEmailResponse | void> => {
    if (!perIp.find.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const parsed = ToolFindEmailRequest.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', details: parsed.error.issues });
    const domain = toolDomain(parsed.data.domain);
    // A name at Gmail is a private mailbox, not a work address.
    if (!domain || isWebmailDomain(domain)) return reply.code(400).send({ error: 'invalid_request' });
    const person = { firstName: parsed.data.firstName, lastName: parsed.data.lastName };
    if (!(await human(parsed.data.turnstileToken, req.ip))) return reply.code(403).send({ error: 'captcha_failed' });

    const sql = opts.getSql();
    const answer = { domain, ...person };
    const optedOut = { status: 'opted_out' as const, email: null, pattern: null, rejected: 0, reason: null, mxHost: null, depth: 'domain' as const };
    if (await isDomainSuppressed(sql, domain)) return { ...answer, ...optedOut, patternSource: 'common' };
    const pattern = await knownPattern(sql, domain);
    const patternSource = pattern ? ('domain' as const) : ('common' as const);
    const ranked = finderCandidates(person, pattern).map((c) => ({ address: `${c.local}@${domain}`, pattern: c.pattern }));
    // A name with no letters a mail server takes gives nothing to try.
    if (ranked.length === 0) return reply.code(400).send({ error: 'invalid_request' });
    const blocked = await suppressedAddresses(sql, ranked.map((c) => c.address));
    const allowed = ranked.filter((c) => !blocked.has(c.address));
    if (allowed.length === 0) return { ...answer, ...optedOut, patternSource };
    if (!daily.find.take('all')) return reply.code(429).send({ error: 'busy' });

    const probed = daily.probes.take('all');
    let probe: Pick<DomainProbe, 'catchAll' | 'results' | 'reason' | 'mxHost'>;
    if (probed) {
      const groups = [allowed.map((c) => ({ address: c.address, tag: c.pattern }))];
      const maxRcpt = pattern ? FINDER_MAX_RCPT.knownPattern : FINDER_MAX_RCPT.unknownPattern;
      probe = await opts.verifier.full.probeDomain(domain, groups, { maxRcpt });
    } else {
      // No probe budget left: earlier answers from the shared cache, else DNS only.
      const results = await Promise.all(allowed.map((c) => opts.verifier.lite.verify(c.address)));
      const gate = results.find((r) => GATE_REASONS.has(r.reason));
      probe = { catchAll: null, results, reason: gate?.reason ?? null, mxHost: results[0]?.mxHost ?? null };
    }
    return { ...answer, patternSource, ...finderOutcome(allowed, probe, probed) };
  });

  app.post('/catch-all', async (req, reply): Promise<ToolCatchAllResponse | void> => {
    if (!perIp.catchAll.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const parsed = ToolCatchAllRequest.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', details: parsed.error.issues });
    const domain = toolDomain(parsed.data.domain);
    if (!domain) return reply.code(400).send({ error: 'invalid_request' });
    if (!(await human(parsed.data.turnstileToken, req.ip))) return reply.code(403).send({ error: 'captcha_failed' });

    if (await isDomainSuppressed(opts.getSql(), domain)) {
      return { domain, status: 'opted_out', reason: null, mxHost: null, depth: 'domain', cached: false };
    }
    const remembered = catchAllMemory.get(domain);
    if (remembered) return { domain, ...remembered, cached: true };
    if (!daily.catchAll.take('all')) return reply.code(429).send({ error: 'busy' });

    const probed = daily.probes.take('all');
    // With probing, one session that asks about a made up address and stops; without, DNS only.
    const probe = probed
      ? await opts.verifier.full.probeDomain(domain, catchAllProbeGroups(domain), { maxRcpt: 1 })
      : await opts.verifier.lite.probeDomain(domain, []);
    const outcome = catchAllOutcome(probe, probed);
    catchAllMemory.set(domain, outcome);
    return { domain, ...outcome, cached: false };
  });

  app.post('/mx-lookup', async (req, reply): Promise<ToolMxLookupResponse | void> => {
    if (!perIp.dns.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const parsed = ToolMxLookupRequest.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', details: parsed.error.issues });
    const domain = toolDomain(parsed.data.domain);
    if (!domain) return reply.code(400).send({ error: 'invalid_request' });
    return mxLookup(domain, opts.authDns);
  });

  app.post('/disposable', async (req, reply): Promise<ToolDisposableResponse | void> => {
    if (!perIp.dns.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const parsed = ToolDisposableRequest.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', details: parsed.error.issues });
    return checkDisposable(parsed.data.input, opts.authDns);
  });
};

/** A typed-in domain, or the domain of a typed-in address, normalized. */
function toolDomain(raw: string): string | null {
  return normalizeDomain(raw.toLowerCase().replace(/^.*@/, ''));
}

/** Test overrides for the free tools. */
export interface ToolsOverrides {
  /** The free tools' verifier, crawler, DNS and Turnstile. Tests swap in fakes. */
  tools?: Partial<Omit<ToolsRoutesOptions, 'getSql'>>;
}

/** Public, no auth: the free tools on nvoke.run/tools. */
export async function registerTools(
  app: FastifyInstance,
  { env, getSql, overrides }: RouteContext<ToolsOverrides>,
): Promise<void> {
  await app.register(toolsRoutes, { prefix: '/v1/tools', ...createToolsDeps(getSql, env), ...overrides.tools });
}
