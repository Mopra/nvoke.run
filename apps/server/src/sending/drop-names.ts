// Names the personal addresses drop searches stored before launch posts gave
// founder names (feed/founders.ts, migration 1901) and lone first names
// (max@) read as names (leads/patterns.ts, nameFromLocal). An unnamed
// address of a drop search is read again against the people the company's
// site printed and the founders its feed item names, the way the crawl now
// reads it (worker/pipeline.ts). Then a people_only campaign's leads skipped
// as not_person whose address now has a name are let go, so the next enroll
// tick takes them in again (sending/enroll.ts) and they are written and sent
// like any new lead, under the campaign's daily_new.

import type { Sql } from 'postgres';
import { itemPeople, type FeedItemRow } from '../feed/drops.js';
import { seniorityOf } from '../leads/extract.js';
import { nameFromLocal, type NamedPerson } from '../leads/patterns.js';
import { ENROLL_STATUSES } from './enroll.js';

export interface DropName {
  emailId: string;
  address: string;
  firstName: string;
  lastName: string | null;
  /** Set when the name is a founder the feed item named: their title, else 'Founder'. */
  title: string | null;
}

export interface DropNamesResult {
  named: DropName[];
  /** Unnamed personal addresses of drop searches looked at. */
  looked: number;
  /** Leads of the campaign skipped as not_person whose address now has a name. */
  reenrolled: number;
}

const firstWord = (s: string) => (s.trim().split(/\s+/)[0] ?? '').toLowerCase();

/**
 * Reads names for unnamed personal addresses of drop searches and, with
 * `campaignId`, counts (and with `apply` deletes) that campaign's not_person
 * skips whose address has a name now. Changes nothing unless `apply`.
 * Throws before any write unless the campaign is a people_only autopilot
 * campaign the enroll tick still takes leads into: any other would lose the
 * skips it lets go for good.
 */
export async function nameDropEmails(sql: Sql, opts: { apply: boolean; campaignId?: string }): Promise<DropNamesResult> {
  if (opts.campaignId !== undefined) {
    const [c] = await sql<{ autopilot: boolean; people_only: boolean; status: string }[]>`
      select autopilot, people_only, status from campaigns where id::text = ${opts.campaignId}
    `;
    if (!c) throw new Error(`no campaign ${opts.campaignId}`);
    if (!c.autopilot || !c.people_only || !ENROLL_STATUSES.includes(c.status)) {
      throw new Error(`campaign ${opts.campaignId} does not enroll people_only leads (autopilot ${c.autopilot}, people_only ${c.people_only}, status ${c.status})`);
    }
  }
  const rows = await sql<{ id: string; address: string; company_id: string; domain: string }[]>`
    select e.id, e.address, e.company_id, co.domain
    from emails e
    join searches s on s.id = e.search_id
    join companies co on co.id = e.company_id
    where s.kind = 'drop' and e.kind = 'personal' and e.first_name is null and e.person_id is null
    order by e.created_at, e.id
  `;
  const companyIds = [...new Set(rows.map((r) => r.company_id))];
  const domains = [...new Set(rows.map((r) => r.domain))];
  const printed = new Map<string, NamedPerson[]>();
  if (companyIds.length > 0) {
    for (const p of await sql<{ company_id: string; first_name: string; last_name: string }[]>`
      select company_id, first_name, last_name from people where company_id = any(${companyIds}::uuid[]) order by created_at, id
    `) {
      printed.set(p.company_id, [...(printed.get(p.company_id) ?? []), { firstName: p.first_name, lastName: p.last_name }]);
    }
  }
  const founders = new Map<string, Array<NamedPerson & { title: string }>>();
  if (domains.length > 0) {
    for (const f of await sql<(Pick<FeedItemRow, 'source' | 'name' | 'tagline' | 'description' | 'people'> & { domain: string })[]>`
      select domain, source, name, tagline, description, people from feed_items where domain = any(${domains}::text[]) order by id
    `) {
      const list = founders.get(f.domain) ?? [];
      for (const p of itemPeople(f)) {
        const firstName = p.firstName?.trim() ?? '';
        const lastName = p.lastName?.trim() ?? '';
        if (!firstName || list.some((q) => q.firstName.toLowerCase() === firstName.toLowerCase() && q.lastName.toLowerCase() === lastName.toLowerCase())) continue;
        list.push({ firstName, lastName, title: p.title?.trim() || 'Founder' });
      }
      founders.set(f.domain, list);
    }
  }

  const named: DropName[] = [];
  for (const r of rows) {
    const known = founders.get(r.domain) ?? [];
    const read = nameFromLocal(r.address.slice(0, r.address.lastIndexOf('@')), [...(printed.get(r.company_id) ?? []), ...known]);
    if (!read) continue;
    // The founder this name is, when exactly one person fits and that is a founder: they give the title.
    const fitsName = (p: NamedPerson) =>
      firstWord(p.firstName) === read.firstName.toLowerCase() && (!read.lastName || p.lastName.toLowerCase() === read.lastName.toLowerCase());
    const fits = (printed.get(r.company_id) ?? []).some(fitsName) ? [] : known.filter(fitsName);
    named.push({
      emailId: r.id,
      address: r.address,
      firstName: read.firstName,
      lastName: read.lastName || null,
      title: fits.length === 1 ? fits[0]!.title : null,
    });
  }

  if (opts.apply) {
    for (const n of named) {
      await sql`
        update emails set first_name = ${n.firstName}, last_name = ${n.lastName},
          title = coalesce(title, ${n.title}), seniority = coalesce(seniority, ${n.title ? seniorityOf(n.title) : null})
        where id = ${n.emailId} and first_name is null
      `;
    }
  }

  let reenrolled = 0;
  if (opts.campaignId) {
    // Before apply the names are not stored yet: the dry run counts the emails this run names too.
    const ids = opts.apply ? [] : named.map((n) => n.emailId);
    const freed = await sql<{ id: string }[]>`
      select l.id from campaign_leads l join emails e on e.id = l.email_id
      where l.campaign_id = ${opts.campaignId} and l.status = 'skipped' and l.skip_reason = 'not_person'
        and (e.first_name is not null ${ids.length > 0 ? sql`or e.id = any(${ids}::uuid[])` : sql``})
    `;
    if (opts.apply && freed.length > 0) await sql`delete from campaign_leads where id = any(${freed.map((f) => f.id)}::uuid[])`;
    reenrolled = freed.length;
  }
  return { named, looked: rows.length, reenrolled };
}
