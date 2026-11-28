// The /v1 lead routes (docs/spec/api.md). Registered as one plugin that
// expects request.userId to be set by an upstream auth preHandler. app.ts
// passes `app.requireAuth` (device token or Clerk JWT) as `authenticate`,
// which also creates the account on the first authenticated request.

import type { FastifyInstance, FastifyPluginAsync, FastifyReply, preHandlerAsyncHookHandler } from 'fastify';
import type { Sql } from 'postgres';
import type { z } from 'zod';
import {
  CompaniesQuery,
  CompanyParams,
  CreateSearchRequest,
  DraftOpenersRequest,
  EmailParams,
  LeadFilters,
  LocalCrawlClaimRequest,
  LocalCrawlResultRequest,
  SEARCH_LIMIT_DEFAULT,
  SearchIdParams,
  SearchMoreRequest,
  emailWeight,
  UpdateCompanyRequest,
  UpdateSearchRequest,
  type CompaniesPage,
  type Company,
  type DraftOpenersResponse,
  type LeadsErrorCode,
  type LocalCrawlClaimResponse,
  type LocalCrawlResultResponse,
  type Search,
  type SearchListResponse,
} from '@nvoke/shared';
import { toCsv } from '../../leads/csv.js';
import { maxSearchLimit } from '../../leads/plans.js';
import { ensureAccount, quotaExhausted } from '../../leads/quota.js';
import { claimLocalCrawl, submitLocalCrawl } from '../../leads/local-crawl.js';
import { kindPaused, requestNeedsSource } from '../../leads/source-pause.js';
import {
  cancelSearch,
  createSearch,
  searchMore,
  deleteCompany,
  deleteEmail,
  deleteSearch,
  exportRows,
  getCompany,
  getSearch,
  listCompanies,
  listSearches,
  updateCompany,
  updateSearch,
} from '../../leads/repo.js';
import type { Ai } from '../../ai/client.js';
import { queueOpeners } from '../../openers/openers.js';
import { requireUser } from '../user.js';
import type { RouteContext } from './context.js';

export interface LeadsRoutesOptions {
  /** Lazily returns the pool, so the API boots without a database. */
  getSql: () => Sql;
  /** Upstream auth that sets request.userId. Optional when an outer scope already ran it. */
  authenticate?: preHandlerAsyncHookHandler;
  /** Where a human upgrades, sent with `quota_exceeded`. */
  billingUrl?: string;
  /** Claude, asked whether openers can be drafted now. Without it they cannot. */
  getAi?: () => Ai;
}

function sendError(reply: FastifyReply, status: number, error: LeadsErrorCode, details?: unknown) {
  return reply.code(status).send(details === undefined ? { error } : { error, details });
}

function parse<T extends z.ZodType>(schema: T, value: unknown): { ok: true; data: z.infer<T> } | { ok: false; issues: unknown } {
  const result = schema.safeParse(value);
  return result.success ? { ok: true, data: result.data } : { ok: false, issues: result.error.issues };
}

/** The request with its limit settled under the plan's `max`: a list is as long as it is, the limit only cuts it. */
function withLimit(request: CreateSearchRequest, max: number): { request: CreateSearchRequest; limit: number } {
  if (request.kind !== 'domains') return { request, limit: Math.min(request.limit ?? SEARCH_LIMIT_DEFAULT, max) };
  const items = request.params.items.slice(0, Math.min(request.limit ?? max, max));
  return { request: { ...request, params: { ...request.params, items } }, limit: items.length };
}

export const leadsRoutes: FastifyPluginAsync<LeadsRoutesOptions> = async (app, opts) => {
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof Error && err.message === 'DATABASE_URL is not set') {
      return sendError(reply, 503, 'database_unavailable');
    }
    req.log.error({ err }, 'lead route failed');
    const status = typeof (err as { statusCode?: unknown }).statusCode === 'number' ? (err as { statusCode: number }).statusCode : 500;
    return reply.code(status).send({ error: status >= 500 ? 'internal_error' : (err as Error).message });
  });

  if (opts.authenticate) app.addHook('preHandler', opts.authenticate);
  app.addHook('preHandler', requireUser);

  app.post('/searches', async (req, reply): Promise<Search | void> => {
    const body = parse(CreateSearchRequest, req.body);
    if (!body.ok) return sendError(reply, 400, 'invalid_request', body.issues);
    const sql = opts.getSql();
    const userId = req.userId!;
    const plan = await ensureAccount(sql, userId);
    if (await quotaExhausted(sql, userId, undefined, emailWeight(body.data.kind))) {
      return reply.code(403).send({ error: 'quota_exceeded', ...(opts.billingUrl ? { billingUrl: opts.billingUrl } : {}) });
    }
    const { request, limit } = withLimit(body.data, maxSearchLimit(plan));
    if (await kindPaused(sql, request.kind, requestNeedsSource(request))) return sendError(reply, 503, 'source_unavailable');
    const search = await createSearch(sql, userId, request, limit);
    return reply.code(201).send(search);
  });

  app.post('/searches/:id/more', async (req, reply): Promise<Search | void> => {
    const params = parse(SearchIdParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const body = parse(SearchMoreRequest, req.body);
    if (!body.ok) return sendError(reply, 400, 'invalid_request', body.issues);
    const sql = opts.getSql();
    const userId = req.userId!;
    const plan = await ensureAccount(sql, userId);
    if (await quotaExhausted(sql, userId, undefined, emailWeight(body.data.kind))) {
      return reply.code(403).send({ error: 'quota_exceeded', ...(opts.billingUrl ? { billingUrl: opts.billingUrl } : {}) });
    }
    const { request, limit } = withLimit(body.data, maxSearchLimit(plan));
    if (await kindPaused(sql, request.kind, requestNeedsSource(request))) return sendError(reply, 503, 'source_unavailable');
    const result = await searchMore(sql, userId, params.data.id, request, limit);
    if (result === null) return sendError(reply, 404, 'not_found');
    if (result === 'running') return sendError(reply, 409, 'search_running');
    if (result === 'kind') return sendError(reply, 400, 'kind_mismatch');
    return result;
  });

  app.get('/searches', async (req): Promise<SearchListResponse> => {
    return { searches: await listSearches(opts.getSql(), req.userId!) };
  });

  app.get('/searches/:id', async (req, reply): Promise<Search | void> => {
    const params = parse(SearchIdParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const search = await getSearch(opts.getSql(), req.userId!, params.data.id);
    return search ?? sendError(reply, 404, 'not_found');
  });

  // Ongoing: a plain words search keeps finding new companies every day after it ends (leads/ongoing.ts).
  // checkInboxes: any search checks its shared inboxes too (leads/check-policy.ts).
  app.patch('/searches/:id', async (req, reply): Promise<Search | void> => {
    const params = parse(SearchIdParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const body = parse(UpdateSearchRequest, req.body);
    if (!body.ok) return sendError(reply, 400, 'invalid_request', body.issues);
    const sql = opts.getSql();
    const userId = req.userId!;
    // Shared inbox checks spend the allowance: refused like a new search once it is used up.
    if (body.data.checkInboxes === true && (await quotaExhausted(sql, userId))) {
      if (!(await getSearch(sql, userId, params.data.id))) return sendError(reply, 404, 'not_found');
      return reply.code(403).send({ error: 'quota_exceeded', ...(opts.billingUrl ? { billingUrl: opts.billingUrl } : {}) });
    }
    const result = await updateSearch(sql, userId, params.data.id, body.data);
    if (result === null) return sendError(reply, 404, 'not_found');
    if (result === 'kind') return sendError(reply, 400, 'ongoing_not_supported');
    if (result === 'canceled') return sendError(reply, 400, 'search_canceled');
    return result;
  });

  app.post('/searches/:id/cancel', async (req, reply): Promise<Search | void> => {
    const params = parse(SearchIdParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const result = await cancelSearch(opts.getSql(), req.userId!, params.data.id);
    if (result === null) return sendError(reply, 404, 'not_found');
    if (result === false) return sendError(reply, 409, 'not_cancelable');
    return result;
  });

  app.delete('/searches/:id', async (req, reply) => {
    const params = parse(SearchIdParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const deleted = await deleteSearch(opts.getSql(), req.userId!, params.data.id);
    if (!deleted) return sendError(reply, 404, 'not_found');
    return reply.code(204).send();
  });

  app.get('/searches/:id/companies', async (req, reply): Promise<CompaniesPage | void> => {
    const params = parse(SearchIdParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const query = parse(CompaniesQuery, req.query);
    if (!query.ok) return sendError(reply, 400, 'invalid_request', query.issues);
    const sql = opts.getSql();
    if (!(await getSearch(sql, req.userId!, params.data.id))) return sendError(reply, 404, 'not_found');
    const page = await listCompanies(sql, req.userId!, params.data.id, query.data);
    if (!page) return sendError(reply, 400, 'invalid_request', [{ message: 'invalid cursor', path: ['cursor'] }]);
    return page;
  });

  app.get('/searches/:id/companies/:companyId', async (req, reply): Promise<Company | void> => {
    const params = parse(CompanyParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const company = await getCompany(opts.getSql(), req.userId!, params.data.id, params.data.companyId);
    return company ?? sendError(reply, 404, 'not_found');
  });

  // Edits and deletes are the user's own: a deleted email stays charged.
  app.patch('/searches/:id/companies/:companyId', async (req, reply): Promise<Company | void> => {
    const params = parse(CompanyParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const body = parse(UpdateCompanyRequest, req.body);
    if (!body.ok) return sendError(reply, 400, 'invalid_request', body.issues);
    const company = await updateCompany(opts.getSql(), req.userId!, params.data.id, params.data.companyId, body.data);
    return company ?? sendError(reply, 404, 'not_found');
  });

  app.delete('/searches/:id/companies/:companyId', async (req, reply) => {
    const params = parse(CompanyParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    if (!(await deleteCompany(opts.getSql(), req.userId!, params.data.id, params.data.companyId))) {
      return sendError(reply, 404, 'not_found');
    }
    return reply.code(204).send();
  });

  app.delete('/searches/:id/companies/:companyId/emails/:emailId', async (req, reply) => {
    const params = parse(EmailParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const { id, companyId, emailId } = params.data;
    if (!(await deleteEmail(opts.getSql(), req.userId!, id, companyId, emailId))) return sendError(reply, 404, 'not_found');
    return reply.code(204).send();
  });

  app.get('/searches/:id/export.csv', async (req, reply) => {
    const params = parse(SearchIdParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const filters = parse(LeadFilters, req.query);
    if (!filters.ok) return sendError(reply, 400, 'invalid_request', filters.issues);
    const sql = opts.getSql();
    if (!(await getSearch(sql, req.userId!, params.data.id))) return sendError(reply, 404, 'not_found');
    const rows = await exportRows(sql, req.userId!, params.data.id, filters.data);
    return reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="nvoke-${params.data.id.slice(0, 8)}.csv"`)
      .header('cache-control', 'no-store')
      .send(toCsv(rows));
  });

  // Openers per company (docs/spec/openers.md): queued here, drafted by the worker.
  app.post('/searches/:id/openers', async (req, reply): Promise<DraftOpenersResponse | void> => {
    const params = parse(SearchIdParams, req.params);
    if (!params.ok) return sendError(reply, 404, 'not_found');
    const body = parse(DraftOpenersRequest, req.body ?? {});
    if (!body.ok) return sendError(reply, 400, 'invalid_request', body.issues);
    const sql = opts.getSql();
    const userId = req.userId!;
    if (!(await getSearch(sql, userId, params.data.id))) return sendError(reply, 404, 'not_found');
    if (!opts.getAi || !(await opts.getAi().ready(userId))) return sendError(reply, 503, 'ai_unavailable');
    const result = await queueOpeners(sql, userId, params.data.id, body.data);
    if (!result) return sendError(reply, 404, 'not_found');
    return reply.code(202).send(result);
  });

  // The desktop's local render crawl (docs/desktop/local-crawl.md).
  app.post('/local-crawl/claim', async (req, reply): Promise<LocalCrawlClaimResponse | void> => {
    const body = parse(LocalCrawlClaimRequest, req.body ?? {});
    if (!body.ok) return sendError(reply, 400, 'invalid_request', body.issues);
    return { tasks: await claimLocalCrawl(opts.getSql(), req.userId!, body.data.max, body.data.reasons) };
  });

  app.post('/local-crawl/results', async (req, reply): Promise<LocalCrawlResultResponse | void> => {
    const body = parse(LocalCrawlResultRequest, req.body);
    if (!body.ok) return sendError(reply, 400, 'invalid_request', body.issues);
    const result = await submitLocalCrawl(opts.getSql(), req.userId!, body.data);
    if (result.status === 'not_found') return sendError(reply, 404, 'not_found');
    if (result.status === 'not_claimed') return sendError(reply, 409, 'not_claimed');
    return { stored: result.stored };
  });
};

export async function registerLeads(app: FastifyInstance, { env, getSql, getAi }: RouteContext): Promise<void> {
  // requireAuth sets request.userId; the plugin's requireUser guard reads it.
  await app.register(leadsRoutes, {
    prefix: '/v1',
    getSql,
    authenticate: app.requireAuth,
    billingUrl: new URL('/desktop/billing', env.SITE_URL).toString(),
    getAi,
  });
}
