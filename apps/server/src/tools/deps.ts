// Production wiring of the free tools from the environment.

import type { Sql } from 'postgres';
import type { Env } from '../env.js';
import { crawlSite } from '../leads/crawl.js';
import { RateLimiter } from '../leads/limits.js';
import { RobotsCache } from '../leads/robots.js';
import { dbVerifyCache } from '../leads/verify/db-cache.js';
import { Verifier } from '../leads/verify/index.js';
import { guardedFetch } from '../profile/guarded-fetch.js';
import type { ToolsRoutesOptions } from '../api/routes/tools.js';
import { turnstileCheck } from './turnstile.js';

/** Pages one public crawl reads, below the pipeline's 8 to stay inside the site's patience. */
const TOOL_CRAWL_MAX_PAGES = 6;

/**
 * The worker's IPv4 SMTP sessions a minute: SMTP_PROBES_PER_MINUTE less the
 * tools' share, since both processes probe from the same VPS address.
 * 0 (no limit) stays 0.
 */
export function workerProbesPerMinute(env: Pick<Env, 'SMTP_PROBES_PER_MINUTE' | 'TOOLS_SMTP_PROBES_PER_MINUTE'>): number {
  return lessToolsShare(env.SMTP_PROBES_PER_MINUTE, env);
}

/** The worker's SMTP sessions a minute in all: SMTP_SESSIONS_PER_MINUTE less the tools' share. */
export function workerSessionsPerMinute(env: Pick<Env, 'SMTP_SESSIONS_PER_MINUTE' | 'TOOLS_SMTP_PROBES_PER_MINUTE'>): number {
  return lessToolsShare(env.SMTP_SESSIONS_PER_MINUTE, env);
}

function lessToolsShare(limit: number, env: Pick<Env, 'TOOLS_SMTP_PROBES_PER_MINUTE'>): number {
  if (limit === 0) return 0;
  return Math.max(1, limit - env.TOOLS_SMTP_PROBES_PER_MINUTE);
}

export function createToolsDeps(getSql: () => Sql, env: Env): Omit<ToolsRoutesOptions, 'limits' | 'now' | 'authDns'> {
  const share = env.TOOLS_SMTP_PROBES_PER_MINUTE;
  const common = { heloName: env.SMTP_HELO_NAME, mailFrom: env.SMTP_PROBE_FROM, preferIpv6: env.SMTP_PREFER_IPV6 };
  // The cache is built per call so the API still boots without DATABASE_URL.
  const cache = {
    get: (address: string) => dbVerifyCache(getSql()).get(address),
    set: (result: Parameters<ReturnType<typeof dbVerifyCache>['set']>[0]) => dbVerifyCache(getSql()).set(result),
  };
  const full = new Verifier({
    ...common,
    smtpEnabled: env.SMTP_PROBE_ENABLED && share > 0,
    probesPerMinute: share,
    sessionsPerMinute: share,
    cache,
  });
  const lite = new Verifier({ ...common, smtpEnabled: false, cache });

  // A typed-in domain must not reach the VPS's own network. guardedFetch
  // checks the address on the socket itself, so DNS rebinding cannot slip by.
  const fetchImpl = guardedFetch({ allowPrivate: false });
  const limiter = new RateLimiter(1_000);
  const crawlDeps = { fetch: fetchImpl, limiter, robots: new RobotsCache({ fetch: fetchImpl, limiter }) };

  return {
    getSql,
    verifier: { full, lite },
    crawl: (website, domain, signal) => crawlSite(website, domain, crawlDeps, { signal, maxPages: TOOL_CRAWL_MAX_PAGES }),
    turnstile: env.TURNSTILE_SECRET_KEY ? turnstileCheck(env.TURNSTILE_SECRET_KEY) : null,
  };
}
