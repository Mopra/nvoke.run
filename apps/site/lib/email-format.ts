import {
  EmailFormatIndexResponse,
  EmailFormatResponse,
  type EmailFormatSummary,
  type EmailPatternId,
} from '@nvoke/shared';
import { apiUrl } from './api';

/*
 * Email format pages (docs/spec/email-format-pages.md). The API derives each
 * company's address pattern from addresses nvoke already holds; this file
 * fetches it for static pages that revalidate once a day. An unreachable
 * API never fails the build: the index comes back empty and a page 404s.
 */

/** Pages and the index revalidate once a day. */
export const REVALIDATE = 86_400;
/** A page whose API call failed tries again in five minutes. */
export const RETRY_REVALIDATE = 300;
/** Pages prerendered at build time; the rest render on first visit. */
export const PRERENDER = 200;

export type { EmailFormatResponse, EmailFormatSummary };

/** Every domain with a page, best evidence first. Empty when the API is down. */
export async function fetchEmailFormatIndex(): Promise<EmailFormatSummary[]> {
  try {
    const res = await fetch(`${apiUrl}/v1/email-formats`, { next: { revalidate: REVALIDATE } });
    if (!res.ok) return [];
    return EmailFormatIndexResponse.parse(await res.json()).domains;
  } catch {
    return [];
  }
}

/** One domain's page; null when there is none (thin data, opted out) or the API is down. */
export async function fetchEmailFormat(domain: string): Promise<EmailFormatResponse | null> {
  try {
    const res = await fetch(`${apiUrl}/v1/email-formats/${encodeURIComponent(domain)}`, {
      next: { revalidate: REVALIDATE },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`email format ${res.status}`);
    return EmailFormatResponse.parse(await res.json());
  } catch {
    // A short lived fetch lowers this render's revalidate, so the 404 does not stick for a day.
    await fetch(`${apiUrl}/health`, { next: { revalidate: RETRY_REVALIDATE } }).catch(() => null);
    return null;
  }
}

/** How each pattern reads in words. */
export const PATTERN_WORDS: Record<EmailPatternId, string> = {
  first: 'first name',
  'first.last': 'first name, dot, last name',
  firstlast: 'first name and last name, no separator',
  flast: 'first initial and last name',
  'f.last': 'first initial, dot, last name',
  firstl: 'first name and last initial',
  first_last: 'first name, underscore, last name',
  last: 'last name',
  'first-last': 'first name, hyphen, last name',
  'last.first': 'last name, dot, first name',
  lastf: 'last name and first initial',
  'first.l': 'first name, dot, last initial',
  lastfirst: 'last name and first name, no separator',
  'l.first': 'last initial, dot, first name',
};

/** The local part as a template: {first}.{last}. */
export function patternLocal(pattern: EmailPatternId): string {
  const local: Record<EmailPatternId, string> = {
    first: '{first}',
    'first.last': '{first}.{last}',
    firstlast: '{first}{last}',
    flast: '{f}{last}',
    'f.last': '{f}.{last}',
    firstl: '{first}{l}',
    first_last: '{first}_{last}',
    last: '{last}',
    'first-last': '{first}-{last}',
    'last.first': '{last}.{first}',
    lastf: '{last}{f}',
    'first.l': '{first}.{l}',
    lastfirst: '{last}{first}',
    'l.first': '{l}.{first}',
  };
  return local[pattern];
}

/** The pattern as a template: {first}.{last}@domain. */
export function patternTemplate(pattern: EmailPatternId, domain: string): string {
  return `${patternLocal(pattern)}@${domain}`;
}

/** 0.8667 as 87%. */
export function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/** 2026-11 as November 2026. */
export function monthName(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  if (!y || !m) return yyyyMm;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Sign-up link tagged as coming from an email format page. */
export function formatSignUpHref(medium: 'format_result' | 'format_footer', domain?: string): string {
  const q = new URLSearchParams({ utm_source: 'email_format', utm_medium: medium, utm_campaign: domain ?? 'index' });
  return `/sign-up?${q.toString()}`;
}
