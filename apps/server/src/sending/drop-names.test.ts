import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ensureAccount } from '../leads/quota.js';
import { createTestDb, type TestDb } from '../testing/db.js';
import { nameDropEmails } from './drop-names.js';

let db: TestDb;

beforeAll(async () => {
  db = await createTestDb();
});
afterAll(async () => {
  await db.drop();
});
beforeEach(async () => {
  await db.sql`truncate accounts, jobs, suppressions, feed_items cascade`;
  await ensureAccount(db.sql, 'u1');
});

async function dropSearch(): Promise<string> {
  const [d] = await db.sql<{ id: string }[]>`
    insert into drops (clerk_user_id, name, sources, daily_limit) values ('u1', 'Launches', '{show_hn}', 10) returning id`;
  const [s] = await db.sql<{ id: string }[]>`
    insert into searches (clerk_user_id, kind, "limit", drop_id) values ('u1', 'drop', 50, ${d!.id}) returning id`;
  return s!.id;
}

async function company(searchId: string, domain: string): Promise<string> {
  const [row] = await db.sql<{ id: string }[]>`
    insert into companies (search_id, clerk_user_id, name, domain, website, source)
    values (${searchId}, 'u1', ${domain.split('.')[0]!}, ${domain}, ${`https://${domain}/`}, 'test')
    returning id`;
  return row!.id;
}

async function email(searchId: string, companyId: string, address: string, firstName: string | null = null): Promise<string> {
  const [row] = await db.sql<{ id: string }[]>`
    insert into emails (company_id, search_id, clerk_user_id, address, kind, verification, first_name)
    values (${companyId}, ${searchId}, 'u1', ${address}, 'personal', 'valid', ${firstName})
    returning id`;
  return row!.id;
}

async function feedItem(domain: string, people: unknown): Promise<void> {
  await db.sql`
    insert into feed_items (source, source_ref, name, website, domain, search_text, people)
    values ('show_hn', ${domain}, ${domain.split('.')[0]!}, ${`https://${domain}`}, ${domain}, ${domain}, ${db.sql.json(people as never)})`;
}

async function skipped(campaignId: string, emailId: string, address: string): Promise<void> {
  await db.sql`
    insert into campaign_leads (campaign_id, clerk_user_id, address, company_name, domain, status, skip_reason, email_id)
    values (${campaignId}, 'u1', ${address}, 'Co', ${address.split('@')[1]!}, 'skipped', 'not_person', ${emailId})`;
}

async function campaign(o: { autopilot?: boolean; status?: string } = {}): Promise<string> {
  const [c] = await db.sql<{ id: string }[]>`
    insert into campaigns (clerk_user_id, name, steps, schedule, autopilot, people_only, status)
    values ('u1', 'Buyers', '[]', '{}', ${o.autopilot ?? true}, true, ${o.status ?? 'sending'}) returning id`;
  return c!.id;
}

describe('nameDropEmails', () => {
  it('names founders and common first names, leaves role and unknown words alone', async () => {
    const s = await dropSearch();
    const acme = await company(s, 'acme.com');
    await feedItem('acme.com', [{ firstName: 'Max', lastName: 'Power', title: null }]);
    await email(s, acme, 'max@acme.com');
    await email(s, acme, 'founders@acme.com');
    await email(s, acme, 'zorblat@acme.com');
    await email(s, await company(s, 'beta.io'), 'sarah@beta.io');

    const res = await nameDropEmails(db.sql, { apply: false });
    expect(res.looked).toBe(4);
    expect(res.named.map((n) => [n.address, n.firstName, n.lastName, n.title])).toEqual([
      ['max@acme.com', 'Max', 'Power', 'Founder'],
      ['sarah@beta.io', 'Sarah', null, null],
    ]);
    // A dry run writes nothing.
    const [named] = await db.sql<{ n: number }[]>`select count(*)::int as n from emails where first_name is not null`;
    expect(named!.n).toBe(0);

    await nameDropEmails(db.sql, { apply: true });
    const rows = await db.sql<{ address: string; first_name: string | null; last_name: string | null; title: string | null; seniority: string | null }[]>`
      select address, first_name, last_name, title, seniority from emails order by address`;
    const max = rows.find((r) => r.address === 'max@acme.com')!;
    expect(max).toMatchObject({ first_name: 'Max', last_name: 'Power', title: 'Founder' });
    expect(max.seniority).not.toBeNull();
    expect(rows.find((r) => r.address === 'founders@acme.com')!.first_name).toBeNull();
    expect(rows.find((r) => r.address === 'zorblat@acme.com')!.first_name).toBeNull();
  });

  it('skips addresses of other searches and already named ones', async () => {
    const [local] = await db.sql<{ id: string }[]>`
      insert into searches (clerk_user_id, kind, "limit") values ('u1', 'local', 50) returning id`;
    await email(local!.id, await company(local!.id, 'shop.dk'), 'sarah@shop.dk');
    const s = await dropSearch();
    await email(s, await company(s, 'gamma.io'), 'anna@gamma.io', 'Anna');

    const res = await nameDropEmails(db.sql, { apply: true });
    expect(res.looked).toBe(0);
    expect(res.named).toEqual([]);
  });

  it('lets go only the not_person skips whose address now has a name', async () => {
    const s = await dropSearch();
    const acme = await company(s, 'acme.com');
    await feedItem('acme.com', [{ firstName: 'Max', lastName: 'Power', title: 'CEO' }]);
    const max = await email(s, acme, 'max@acme.com');
    const role = await email(s, acme, 'founders@acme.com');
    const c = await campaign();
    const other = await campaign();
    await skipped(c, max, 'max@acme.com');
    await skipped(c, role, 'founders@acme.com');
    await skipped(other, max, 'max@acme.com');

    const dry = await nameDropEmails(db.sql, { apply: false, campaignId: c });
    expect(dry.reenrolled).toBe(1);
    const [before] = await db.sql<{ n: number }[]>`select count(*)::int as n from campaign_leads`;
    expect(before!.n).toBe(3);

    const res = await nameDropEmails(db.sql, { apply: true, campaignId: c });
    expect(res.named[0]!.title).toBe('CEO');
    expect(res.reenrolled).toBe(1);
    const left = await db.sql<{ campaign_id: string; address: string }[]>`select campaign_id, address from campaign_leads order by address`;
    expect(left).toEqual([
      { campaign_id: c, address: 'founders@acme.com' },
      { campaign_id: other, address: 'max@acme.com' },
    ]);
  });

  it('refuses a campaign the enroll tick would not take leads into again, before writing', async () => {
    const s = await dropSearch();
    await email(s, await company(s, 'beta.io'), 'sarah@beta.io');
    const manual = await campaign({ autopilot: false });
    const done = await campaign({ status: 'done' });

    await expect(nameDropEmails(db.sql, { apply: true, campaignId: manual })).rejects.toThrow(/does not enroll/);
    await expect(nameDropEmails(db.sql, { apply: true, campaignId: done })).rejects.toThrow(/does not enroll/);
    await expect(nameDropEmails(db.sql, { apply: true, campaignId: 'nope' })).rejects.toThrow(/no campaign/);
    const [named] = await db.sql<{ n: number }[]>`select count(*)::int as n from emails where first_name is not null`;
    expect(named!.n).toBe(0);
  });
});
