// Public email format pages (docs/spec/email-format-pages.md), read by
// nvoke.run/email-format at build time and on revalidation. No sign-in,
// read only, patterns and counts only (src/seo/email-formats.ts). A domain
// below the evidence threshold or opted out answers 404, so the site shows
// no thin page and no page for a domain that asked to be left alone.

import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import type { Sql } from 'postgres';
import type { EmailFormatIndexResponse, EmailFormatResponse } from '@nvoke/shared';
import { normalizeDomain } from '../../leads/domain.js';
import { systemDns, type DnsLike } from '../../leads/verify/mx.js';
import { fixedWindowLimiter } from '../../privacy/rate-limit.js';
import { createEmailFormats } from '../../seo/email-formats.js';
import type { RouteContext } from './context.js';

export interface EmailFormatsRoutesOptions {
  /** Lazily returns the pool, so the API boots without a database. */
  getSql: () => Sql;
  dns?: DnsLike;
  /** Requests per client IP a minute. The site's build fetches many pages from one address. */
  perMinute?: number;
  now?: () => Date;
}

const CACHE = 'public, max-age=3600';

export const emailFormatsRoutes: FastifyPluginAsync<EmailFormatsRoutesOptions> = async (app, opts) => {
  const formats = createEmailFormats({ getSql: opts.getSql, dns: opts.dns ?? systemDns(3_000), now: opts.now });
  const limiter = fixedWindowLimiter(opts.perMinute ?? 600, 60_000);

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof Error && err.message === 'DATABASE_URL is not set') {
      return reply.code(503).send({ error: 'database_unavailable' });
    }
    req.log.error({ err }, 'email formats route failed');
    return reply.code(500).send({ error: 'internal_error' });
  });

  app.get('/', async (req, reply): Promise<EmailFormatIndexResponse | void> => {
    if (!limiter.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const domains = await formats.index();
    reply.header('cache-control', CACHE);
    return { domains, generatedAt: new Date().toISOString() };
  });

  app.get<{ Params: { domain: string } }>('/:domain', async (req, reply): Promise<EmailFormatResponse | void> => {
    if (!limiter.take(req.ip)) return reply.code(429).send({ error: 'rate_limited' });
    const domain = normalizeDomain(req.params.domain.toLowerCase());
    const page = domain ? await formats.page(domain) : null;
    if (!page) return reply.code(404).send({ error: 'not_found' });
    reply.header('cache-control', CACHE);
    return page;
  });
};

/** Test overrides for the email format routes. */
export interface EmailFormatsOverrides {
  emailFormats?: Partial<Omit<EmailFormatsRoutesOptions, 'getSql'>>;
}

/** Public, no auth: the email format pages on nvoke.run. */
export async function registerEmailFormats(
  app: FastifyInstance,
  { getSql, overrides }: RouteContext<EmailFormatsOverrides>,
): Promise<void> {
  await app.register(emailFormatsRoutes, { prefix: '/v1/email-formats', getSql, ...overrides.emailFormats });
}
