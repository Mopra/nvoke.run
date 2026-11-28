import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LeadListResponse, LeadListsResponse } from '@nvoke/shared';
import { createTestDb, type TestDb } from '../../testing/db.js';
import { domainHash } from '../../leads/suppression.js';
import { publicListsRoutes, type PublicListsRoutesOptions } from './public-lists.js';

let db: TestDb;

beforeAll(async () => {
  db = await createTestDb();
});

afterAll(async () => {
  await db.drop();
});

beforeEach(async () => {
  await db.sql`truncate accounts, searches, suppressions, email_checks cascade`;
});

async function makeApp(over: Partial<PublicListsRoutesOptions> = {}): Promise<FastifyInstance> {
  const app = Fastify();
  await app.register(publicListsRoutes, { prefix: '/v1/lead-lists', getSql: () => db.sql, ttlMs: 0, ...over });
  return app;
}

/** One search with `n` Chicago dentists, the first `withEmail` of them with a checked address. */
async function seed(user: string, n: number, withEmail: number, prefix = 'dent') {
  await db.sql`insert into accounts (clerk_user_id) values (${user}) on conflict do nothing`;
  const [s] = await db.sql<{ id: string }[]>`
    insert into searches (clerk_user_id, kind, params, "limit") values (${user}, 'icp', ${db.sql.json({ description: 'secret words' })}, 50) returning id`;
  for (let i = 0; i < n; i++) {
    const domain = `${prefix}${i}.com`;
    const [c] = await db.sql<{ id: string }[]>`
      insert into companies (search_id, clerk_user_id, name, domain, website, source, location, phone, category)
      values (${s!.id}, ${user}, ${`${prefix} ${i} Dental`}, ${domain}, ${`https://${domain}/`}, 'osm', ${'Lincoln Ave 1, 60613 Chicago'}, '+1 312 555 0100', 'amenity=dentist')
      returning id`;
    if (i < withEmail) {
      const address = `jane.doe@${domain}`;
      await db.sql`
        insert into emails (company_id, search_id, clerk_user_id, address, kind, source_url, verification)
        values (${c!.id}, ${s!.id}, ${user}, ${address}, 'personal', ${`https://${domain}/team`}, 'valid')`;
      await db.sql`insert into email_checks (address, verification, mx_host, checked_at) values (${address}, 'valid', 'aspmx.l.google.com', now()) on conflict do nothing`;
    }
  }
}

describe('lead lists', () => {
  it('lists qualifying pages and serves one, with no addresses, people, phones or searches', async () => {
    await seed('alice', 8, 4);
    await seed('bob', 8, 2, 'dent'); // the same domains again: counted once
    await seed('bob', 4, 0, 'more');
    const app = await makeApp();

    const index = LeadListsResponse.parse((await app.inject({ method: 'GET', url: '/v1/lead-lists' })).json());
    expect(index.lists).toEqual([
      expect.objectContaining({ trade: 'dentists', city: 'chicago', businesses: 12, withEmail: 4, verified: 4 }),
    ]);

    const res = await app.inject({ method: 'GET', url: '/v1/lead-lists/dentists/chicago' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toContain('public');
    const page = LeadListResponse.parse(res.json());
    expect(page.sample).toHaveLength(10);
    expect(page.providers).toEqual([]); // 4 checked is under the floor
    const text = res.body;
    expect(text).not.toMatch(/@|jane|doe|555|alice|bob|secret|search/i);
    await app.close();
  });

  it('answers 404 below the threshold and for unknown slugs', async () => {
    await seed('alice', 9, 9);
    const app = await makeApp();
    expect((await app.inject({ method: 'GET', url: '/v1/lead-lists/dentists/chicago' })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: '/v1/lead-lists/wizards/chicago' })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: '/v1/lead-lists/Dentists/../x' })).statusCode).toBe(404);
    expect(LeadListsResponse.parse((await app.inject({ method: 'GET', url: '/v1/lead-lists' })).json()).lists).toEqual([]);
    await app.close();
  });

  it('leaves suppressed domains out', async () => {
    await seed('alice', 10, 10);
    await db.sql`insert into suppressions (hash, kind, source) values (${domainHash('dent0.com')}, 'domain', 'admin')`;
    const app = await makeApp();
    expect((await app.inject({ method: 'GET', url: '/v1/lead-lists/dentists/chicago' })).statusCode).toBe(404);
    await app.close();
  });

  it('rate limits per client', async () => {
    const app = await makeApp({ rateLimit: { max: 1, windowMs: 60_000 } });
    expect((await app.inject({ method: 'GET', url: '/v1/lead-lists' })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/v1/lead-lists' })).statusCode).toBe(429);
    await app.close();
  });
});
