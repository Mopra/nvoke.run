/**
 * The way into the web app from outside it: sign up and sign in carry the
 * visitor's query params through to /app, and /app turns a trade and a city
 * into a local search ready to start. The contract is in docs/web-app.md.
 */

export type RouteParams = Record<string, string | string[] | undefined>;

export const APP_PATH = '/app';

/** The first value of a route param, trimmed, or undefined when it is empty. */
export function param(params: RouteParams, key: string): string | undefined {
  const raw = params[key];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return value ? value : undefined;
}

/** Clerk's own params, which must not ride along into /app. */
function isClerkParam(key: string): boolean {
  return key.startsWith('__clerk') || key.endsWith('redirect_url');
}

/**
 * A `redirect_url` that stays inside the web app, as a path. Anything else
 * (another host's page, the marketing site) is dropped, so it cannot be used
 * to send someone elsewhere.
 */
function appRedirect(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value, 'https://nvoke.invalid');
    const path = url.pathname.replace(/\/+$/, '');
    if (path !== APP_PATH && !path.startsWith(`${APP_PATH}/`)) return undefined;
    return `${url.pathname}${url.search}`;
  } catch {
    return undefined;
  }
}

/**
 * Where sign up and sign in send the visitor when they are done: the web app
 * page in `redirect_url` when it names one, otherwise /app with every other
 * query param kept (a trade and a city from a lead list page, utm tags).
 */
export function afterAuthPath(params: RouteParams): string {
  const redirect = appRedirect(param(params, 'redirect_url'));
  if (redirect) return redirect;
  const carried = new URLSearchParams();
  for (const key of Object.keys(params)) {
    if (isClerkParam(key)) continue;
    const value = param(params, key);
    if (value) carried.set(key, value);
  }
  const query = carried.toString();
  return query ? `${APP_PATH}?${query}` : APP_PATH;
}

/** At most this many characters are taken from a prefill param. */
export const PREFILL_MAX = 120;

export interface SearchPrefill {
  /** The trade, the local search's "what" (`niche` on the form). */
  niche: string;
  /** The city, the local search's "where". */
  location: string;
}

/** A local search to prefill from `trade` and `city`, or null when neither is there. */
export function prefillFromParams(params: RouteParams): SearchPrefill | null {
  const clip = (value: string | undefined) => (value ?? '').slice(0, PREFILL_MAX);
  const niche = clip(param(params, 'trade'));
  const location = clip(param(params, 'city'));
  if (!niche && !location) return null;
  return { niche, location };
}

/** The New search page with the local form filled in from a prefill. */
export function prefillPath(prefill: SearchPrefill): string {
  const query = new URLSearchParams({ kind: 'local' });
  if (prefill.niche) query.set('trade', prefill.niche);
  if (prefill.location) query.set('city', prefill.location);
  return `${APP_PATH}/new?${query.toString()}`;
}
