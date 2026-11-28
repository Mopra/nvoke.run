import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { EmailFormatIndexResponse, EmailFormatResponse } from '@nvoke/shared';
import { ensureAccount } from '../../leads/quota.js';
import { createSearch } from '../../leads/repo.js';
import { domainHash } from '../../leads/suppression.js';
import type { DnsLike } from '../../leads/verify/mx.js';
import { createTestDb, type TestDb } from '../../testing/db.js';
import { emailFormatsRoutes } from './public-email-formats.js';

let db: TestDb;

beforeAll(async () => {
  db = await createTestDb();
});

afterAll(async () => {
  await db.drop();
});

beforeEach(async () => {
  await db.sql`truncate suppressions, domains, email_checks, searches cascade`;
});

const dns: DnsLike = {
  resolveMx: async (d) => [{ exchange: d === 'acme.dk' ? 'aspmx.l.google.com' : 'acme-x.mail.protection.outlook.com', priority: 10 }],
  resolve4: async () => [],
  resolve6: async () => [],
};

type Person = { first: string; last: string; address: string; foundVia?: 'page' | 'pattern'; verification?: string };

/** One search that found `people` on `domain`, each with an address the site printed. */
async function seed(domain: string, people: Person[], generic: string[] = []) {
  await ensureAccount(db.sql, 'u1');
  const search = await createSearch(db.sql, 'u1', { kind: 'local', params: { niche: 'agencies', location: 'Aarhus' } }, 10);
  const [company] = await db.sql<{ id: string }[]>`
    insert into companies (search_id, clerk_user_id, name, domain, website, source, crawl_status)
    values (${search.id}, 'u1', 'Acme', ${domain}, ${`https://${domain}/`}, 'test', 'done')
    returning id
  `;
  for (const p of people) {
    const [person] = await db.sql<{ id: string }[]>`
      insert into people (company_id, search_id, first_name, last_name, source)
      values (${company!.id}, ${search.id}, ${p.first}, ${p.last}, 'page') returning id
    `;
    await db.sql`
      insert into emails (company_id, search_id, clerk_user_id, address, kind, person_id, first_name, last_name, found_via, verification, checked_at)
      values (${company!.id}, ${search.id}, 'u1', ${p.address}, 'personal', ${person!.id}, ${p.first}, ${p.last},
              ${p.foundVia ?? 'page'}, ${p.verification ?? 'valid'}, now())
    `;
  }
  if (generic.length > 0) {
    await db.sql`insert into domains (domain, crawl_status, crawled_at, recheck_at) values (${domain}, 'done', now(), now() + interval '30 days') on conflict do nothing`;
    for (const address of generic) {
      await db.sql`insert into domain_emails (domain, address, source_url) values (${domain}, ${address}, ${`https://${domain}/`})`;
    }
  }
}

async function makeApp(): Promise<FastifyInstance> {
  const app = Fastify();
  await app.register(emailFormatsRoutes, { prefix: '/v1/email-formats', getSql: () => db.sql, dns });
  await app.ready();
  return app;
}

const ACME: Person[] = [
  { first: 'Anna', last: 'Berg', address: 'anna.berg@acme.dk' },
  { first: 'Eva', last: 'Sand', address: 'eva.sand@acme.dk' },
  { first: 'Ole', last: 'Lund', address: 'ole.lund@acme.dk', verification: 'invalid' },
  { first: 'Jens', last: 'Krogh', address: 'jkrogh@acme.dk' },
];

describe('GET /v1/email-formats', () => {
  it('lists only domains with enough evidence, and pages show patterns, never people', async () => {
    await seed('acme.dk', ACME, ['info@acme.dk', 'sales@acme.dk', 'mette@acme.dk']);
    await seed('beta.dk', [
      { first: 'Kim', last: 'Bo', address: 'kim.bo@beta.dk' },
      { first: 'Lis', last: 'Ry', address: 'lis.ry@beta.dk' },
      // Built from the pattern and not confirmed: not evidence.
      { first: 'Max', last: 'Holm', address: 'max.holm@beta.dk', foundVia: 'pattern', verification: 'catch_all' },
    ]);
    await seed('gamma.dk', [
      { first: 'Ida', last: 'Sø', address: 'ida.so@gamma.dk' },
      { first: 'Bo', last: 'Lind', address: 'bo.lind@gamma.dk' },
      { first: 'Mia', last: 'Dam', address: 'mia.dam@gamma.dk' },
    ]);
    const app = await makeApp();

    const index = EmailFormatIndexResponse.parse((await app.inject({ method: 'GET', url: '/v1/email-formats' })).json());
    expect(index.domains.map((d) => d.domain)).toEqual(['gamma.dk', 'acme.dk']);
    expect(index.domains[1]).toMatchObject({ pattern: 'first.last', example: 'jane.doe@acme.dk', support: 3, share: 0.75, provider: 'Google Workspace' });

    const res = await app.inject({ method: 'GET', url: '/v1/email-formats/ACME.dk' });
    expect(res.statusCode).toBe(200);
    const page = EmailFormatResponse.parse(res.json());
    expect(page).toMatchObject({
      domain: 'acme.dk',
      pattern: { pattern: 'first.last', example: 'jane.doe@acme.dk', count: 3 },
      total: 4,
      others: [{ pattern: 'flast', example: 'jdoe@acme.dk', count: 1 }],
      roles: ['info@acme.dk', 'sales@acme.dk'],
      provider: { name: 'Google Workspace', mxDomain: 'google.com' },
      catchAll: false,
    });
    expect(page.related.map((r) => r.domain)).toEqual(['gamma.dk']);
    const body = res.body.toLowerCase();
    for (const secret of ['anna', 'berg', 'eva', 'sand', 'ole.lund', 'krogh', 'mette']) expect(body).not.toContain(secret);

    expect((await app.inject({ method: 'GET', url: '/v1/email-formats/beta.dk' })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: '/v1/email-formats/nowhere.dk' })).statusCode).toBe(404);
  });

  it('drops an opted-out domain at once, even from the cached index', async () => {
    await seed('acme.dk', ACME);
    const app = await makeApp();
    expect((await app.inject({ method: 'GET', url: '/v1/email-formats/acme.dk' })).statusCode).toBe(200);
    await db.sql`insert into suppressions (hash, kind, source) values (${domainHash('acme.dk')}, 'domain', 'admin')`;
    expect((await app.inject({ method: 'GET', url: '/v1/email-formats/acme.dk' })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: '/v1/email-formats' })).json().domains).toEqual([]);
  });
});
