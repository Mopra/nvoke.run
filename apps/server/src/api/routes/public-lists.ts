// Public lead list data for nvoke.run/leads (docs/spec/lead-list-pages.md).
// No sign-in, read only, aggregates only. The index is built in memory at
// most once an hour (seo/lists.ts), so a request costs no database work.

import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import type { Sql } from 'postgres';
import { LeadListParams, type LeadListResponse, type LeadListsResponse } from '@nvoke/shared';
import { fixedWindowLimiter } from '../../privacy/rate-limit.js';
import { leadListCache } from '../../seo/lists.js';
import type { RouteContext } from './context.js';

export interface PublicListsRoutesOptions {
  /** Lazily returns the pool, so the API boots without a database. */
  getSql: () => Sql;
  /** Requests per client IP per window. The site's renders come from many IPs, so it is generous. */
  rateLimit?: { max: number; windowMs: number };
  /** How long the built index is kept. */
  ttlMs?: number;
}

const CACHE = 'public, max-age=3600, stale-while-revalidate=86400';

export const publicListsRoutes: FastifyPluginAsync<PublicListsRoutesOptions> = async (app, opts) => {
  const { max, windowMs } = opts.rateLimit ?? { max: 600, windowMs: 60 * 60_000 };
  const limiter = fixedWindowLimiter(max, windowMs);
  const cache = leadListCache(opts.getSql, opts.ttlMs);

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof Error && err.message === 'DATABASE_URL is not set') {
      return reply.code(503).send({ error: 'database_unavailable' });
    }
    req.log.error({ err }, 'lead lists route failed');
    return reply.code(500).send({ error: 'internal_error' });
  });

  app.get('/', async (req, reply): Promise<LeadListsResponse | void> => {
    if (!limiter.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const body = await cache.lists();
    return reply.header('cache-control', CACHE).send(body);
  });

  app.get('/:trade/:city', async (req, reply): Promise<LeadListResponse | void> => {
    if (!limiter.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const parsed = LeadListParams.safeParse(req.params);
    if (!parsed.success) return reply.code(404).send({ error: 'not_found' });
    const page = await cache.page(parsed.data.trade, parsed.data.city);
    if (!page) return reply.code(404).send({ error: 'not_found' });
    return reply.header('cache-control', CACHE).send(page);
  });
};

/** Test overrides for the lead list routes. */
export interface PublicListsOverrides {
  publicLists?: Partial<Omit<PublicListsRoutesOptions, 'getSql'>>;
}

/** Public, no auth: the lead list pages on nvoke.run/leads. */
export async function registerPublicLists(
  app: FastifyInstance,
  { getSql, overrides }: RouteContext<PublicListsOverrides>,
): Promise<void> {
  await app.register(publicListsRoutes, { prefix: '/v1/lead-lists', getSql, ...overrides.publicLists });
}
