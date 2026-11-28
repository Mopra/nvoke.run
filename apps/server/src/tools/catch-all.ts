// The free catch-all checker (POST /v1/tools/catch-all). The verifier's
// own detection: one SMTP session that asks about a made up address and
// nothing else (a server that accepts it accepts anything). Answers are kept
// a day in memory, on top of the verifier's hour long memory of the domain.

import type { ToolCatchAllResponse } from '@nvoke/shared';
import { randomBytes } from 'node:crypto';
import type { DomainProbe, ProbeCandidate } from '../leads/verify/index.js';
import { DOMAIN_ONLY, NO_MAIL } from './finder.js';

type Outcome = Pick<ToolCatchAllResponse, 'status' | 'reason' | 'mxHost' | 'depth'>;

/**
 * The one candidate of the probe. probeDomain sends its decoy first and
 * stops at one RCPT, so this address is asked only when the domain was
 * shown not to be catch-all within the hour (then no decoy is sent).
 */
export function catchAllProbeGroups(domain: string): ProbeCandidate[][] {
  return [[{ address: `nvoke-${randomBytes(6).toString('hex')}-nx@${domain}` }]];
}

export function catchAllOutcome(probe: Pick<DomainProbe, 'catchAll' | 'reason' | 'mxHost' | 'results'>, probed: boolean): Outcome {
  const base = { reason: probe.reason, mxHost: probe.mxHost };
  if (probe.reason && NO_MAIL.has(probe.reason)) return { ...base, status: 'no_mail', depth: 'domain' };
  if (probe.catchAll === true) return { ...base, status: 'catch_all', depth: 'mailbox' };
  if (probe.catchAll === false || probe.results.some((r) => r.verification === 'invalid')) {
    return { ...base, status: 'not_catch_all', depth: 'mailbox' };
  }
  const asked = probed && !(probe.reason && DOMAIN_ONLY.has(probe.reason));
  return { ...base, status: 'unknown', depth: asked ? 'mailbox' : 'domain' };
}

/** Settled answers by domain, a day each, at most `max` domains. */
export class CatchAllMemory {
  private readonly map = new Map<string, { at: number; value: Outcome }>();
  constructor(
    private readonly now: () => number,
    private readonly ttlMs = 24 * 60 * 60_000,
    private readonly max = 5_000,
  ) {}

  get(domain: string): Outcome | null {
    const hit = this.map.get(domain);
    if (!hit) return null;
    if (this.now() - hit.at > this.ttlMs) {
      this.map.delete(domain);
      return null;
    }
    return hit.value;
  }

  set(domain: string, value: Outcome): void {
    if (value.status === 'unknown') return;
    this.map.delete(domain);
    this.map.set(domain, { at: this.now(), value });
    if (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }
}
