import { z } from 'zod';

/**
 * Public email format pages (nvoke.run/email-format/<domain>). Facts derived
 * from addresses nvoke already holds: the pattern a company builds its
 * people's addresses with, how many addresses back it, its role inboxes and
 * its mail provider. Never a person's address or name: patterns are shown
 * with the placeholder Jane Doe.
 */

/** Pattern ids, as `packages/server` `leads/patterns.ts` names them. */
export const EmailPatternId = z.enum([
  'first',
  'first.last',
  'firstlast',
  'flast',
  'f.last',
  'firstl',
  'first_last',
  'last',
  'first-last',
  'last.first',
  'lastf',
  'first.l',
  'lastfirst',
  'l.first',
]);
export type EmailPatternId = z.infer<typeof EmailPatternId>;

export const EmailFormatPattern = z.object({
  pattern: EmailPatternId,
  /** The pattern with the placeholder Jane Doe, like `jane.doe@stripe.com`. */
  example: z.string(),
  /** Distinct addresses of named people the pattern explains. */
  count: z.number().int(),
});
export type EmailFormatPattern = z.infer<typeof EmailFormatPattern>;

export const EmailFormatProvider = z.object({
  /** Google Workspace, Microsoft 365, Proofpoint, or `Own mail server`. */
  name: z.string(),
  /** The registrable domain of the first MX host, like `google.com`. */
  mxDomain: z.string(),
});
export type EmailFormatProvider = z.infer<typeof EmailFormatProvider>;

/** One domain of the index, best evidence first. */
export const EmailFormatSummary = z.object({
  domain: z.string(),
  pattern: EmailPatternId,
  example: z.string(),
  /** Addresses that follow the dominant pattern. */
  support: z.number().int(),
  /** Share of all known addresses of named people that follow it, 0 to 1. */
  share: z.number(),
  provider: z.string().nullable(),
  /** Month the newest supporting address was seen, `YYYY-MM`. */
  lastSeen: z.string(),
});
export type EmailFormatSummary = z.infer<typeof EmailFormatSummary>;

/** `GET /v1/email-formats`. */
export const EmailFormatIndexResponse = z.object({
  domains: z.array(EmailFormatSummary),
  generatedAt: z.string(),
});
export type EmailFormatIndexResponse = z.infer<typeof EmailFormatIndexResponse>;

export const EmailFormatParams = z.object({ domain: z.string().min(3).max(253) });
export type EmailFormatParams = z.infer<typeof EmailFormatParams>;

/** `GET /v1/email-formats/:domain`. 404 `not_found` below the threshold or when opted out. */
export const EmailFormatResponse = z.object({
  domain: z.string(),
  /** The dominant pattern. */
  pattern: EmailFormatPattern,
  /** Distinct addresses of named people seen on the domain. */
  total: z.number().int(),
  /** `pattern.count / total`. */
  share: z.number(),
  /** Other patterns seen, most common first. */
  others: z.array(EmailFormatPattern),
  /** Generic company inboxes the site publishes (info@, sales@). Never a person's. */
  roles: z.array(z.string()),
  provider: EmailFormatProvider.nullable(),
  /** True when the mail server accepts any address, false when it rejects unknown ones, null when not known. */
  catchAll: z.boolean().nullable(),
  /** `YYYY-MM`. */
  lastSeen: z.string(),
  /** Other domains with a page: same provider first, then same pattern. */
  related: z.array(EmailFormatSummary),
});
export type EmailFormatResponse = z.infer<typeof EmailFormatResponse>;
