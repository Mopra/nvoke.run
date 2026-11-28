// The free email finder (POST /v1/tools/find-email): one person's address
// at one domain. Candidates come from leads/patterns.ts, ranked by the
// domain's own format when nvoke has seen named addresses there (the same
// evidence the people job uses), else by the global prior. The verifier then
// asks the mail server about them in one session with a decoy, so a
// catch-all domain is told apart from a real hit. Only the address for the
// name asked about ever leaves this module.

import type { Sql } from 'postgres';
import type { ToolFindEmailResponse } from '@nvoke/shared';
import { candidates, inferPattern, type Candidate, type KnownPair, type PatternId } from '../leads/patterns.js';
import { suppressedAddresses } from '../leads/suppression.js';
import type { DomainProbe, VerifyResult } from '../leads/verify/index.js';

/** Candidates tried without a known format; with one, the format's one or two spellings. */
export const FINDER_CANDIDATES = 5;
/** RCPT commands per session, the decoy included. */
export const FINDER_MAX_RCPT = { knownPattern: 3, unknownPattern: 6 } as const;

/**
 * The domain's address format, from addresses whose owner is known: printed
 * next to a name on a page, or found by a probe the server accepted. Never
 * from names read out of the address itself. Opted-out addresses do not count.
 */
export async function knownPattern(sql: Sql, domain: string): Promise<PatternId | null> {
  const rows = await sql<{ address: string; first_name: string; last_name: string }[]>`
    select distinct e.address, e.first_name, e.last_name
    from emails e join companies c on c.id = e.company_id
    where c.domain = ${domain}
      and e.person_id is not null and e.first_name is not null and e.last_name is not null
      and (e.found_via is distinct from 'pattern' or e.verification = 'valid')
    limit 50
  `;
  const blocked = await suppressedAddresses(sql, rows.map((r) => r.address));
  const pairs: KnownPair[] = [];
  for (const r of rows) {
    const [local, at] = r.address.split('@');
    if (local && at === domain && !blocked.has(r.address)) pairs.push({ local, firstName: r.first_name, lastName: r.last_name });
  }
  return inferPattern(pairs)?.pattern ?? null;
}

/** Candidates for the name, most likely first. */
export function finderCandidates(person: { firstName: string; lastName: string }, pattern: PatternId | null): Candidate[] {
  return pattern ? candidates(person, pattern, 2) : candidates(person, null, FINDER_CANDIDATES);
}

/** Gate reasons that mean the domain takes no mail. */
export const NO_MAIL = new Set(['no_mx', 'null_mx', 'parked_domain', 'typo_domain', 'disposable']);
/** Reasons that mean the mailbox was not asked: no probe budget, probing off or port 25 blocked. */
export const DOMAIN_ONLY = new Set(['mx_only', 'mx_only_port25_blocked', 'smtp_paced', 'smtp_throttled']);
/** Reasons a check ends with before any mailbox question: the ones above, no mail, or DNS trouble. */
export const GATE_REASONS = new Set([...NO_MAIL, ...DOMAIN_ONLY, 'dns_error']);

type Outcome = Omit<ToolFindEmailResponse, 'domain' | 'firstName' | 'lastName' | 'patternSource'>;

/**
 * The answer from a probe of the candidates (or, without probe budget, from
 * the cache and DNS: `probe` is then built from lite checks). `ranked` is in
 * order, every address on the domain.
 */
export function finderOutcome(ranked: Array<{ address: string; pattern: string }>, probe: Pick<DomainProbe, 'catchAll' | 'results' | 'reason' | 'mxHost'>, probed: boolean): Outcome {
  const base = { mxHost: probe.mxHost, reason: probe.reason };
  const byAddress = new Map<string, VerifyResult>(probe.results.map((r) => [r.address, r]));
  const notAsked = (reason: string | null) => reason !== null && (DOMAIN_ONLY.has(reason) || reason === 'dns_error');
  const domainOnly = !probed || notAsked(probe.reason);

  if (probe.reason && NO_MAIL.has(probe.reason)) {
    return { ...base, status: 'no_mail', email: null, pattern: null, rejected: 0, depth: 'domain' };
  }
  const hit = ranked.find((c) => byAddress.get(c.address)?.verification === 'valid');
  if (hit) return { ...base, reason: 'rcpt_accepted', status: 'found', email: hit.address, pattern: hit.pattern, rejected: 0, depth: 'mailbox' };

  const rejected = ranked.filter((c) => byAddress.get(c.address)?.verification === 'invalid').length;
  const catchAll = probe.catchAll === true || probe.results.some((r) => r.verification === 'catch_all');
  const top = ranked[0]!;
  if (catchAll) return { ...base, status: 'catch_all', email: top.address, pattern: top.pattern, rejected: 0, depth: 'mailbox' };

  const best = ranked.find((c) => byAddress.get(c.address)?.verification !== 'invalid');
  if (!best) return { ...base, status: 'not_found', email: null, pattern: null, rejected, depth: 'mailbox' };
  // Whether the server was asked about the address handed back.
  const answer = byAddress.get(best.address);
  const asked = answer ? !notAsked(answer.reason) : !domainOnly;
  return { ...base, status: 'unconfirmed', email: best.address, pattern: best.pattern, rejected, depth: asked ? 'mailbox' : 'domain' };
}
