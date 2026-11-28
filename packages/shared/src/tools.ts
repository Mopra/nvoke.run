import { z } from 'zod';
import { Verification } from './leads.ts';

/**
 * Public free tools (no sign-in), shown on nvoke.run/tools. Each route is
 * rate limited per client IP and capped per day. When the server is set up
 * with Turnstile, `turnstileToken` is required.
 */

const turnstileToken = z.string().max(2048).optional().describe('Cloudflare Turnstile token, when the server asks for one.');

/** `POST /v1/tools/verify-email`. */
export const ToolVerifyEmailRequest = z.object({
  email: z.string().trim().min(3).max(320),
  turnstileToken,
});
export type ToolVerifyEmailRequest = z.infer<typeof ToolVerifyEmailRequest>;

export const ToolVerifyEmailResponse = z.object({
  email: z.string(),
  verification: Verification,
  /** Machine readable reason, like `rcpt_accepted`, `no_mx` or `disposable`. */
  reason: z.string(),
  mxHost: z.string().nullable(),
  /**
   * `mailbox`: the mail server was asked about this address (now or within
   * the last week). `domain`: only syntax and DNS were checked, because the
   * free probe budget was used up; the full check runs after signing up.
   */
  depth: z.enum(['mailbox', 'domain']),
});
export type ToolVerifyEmailResponse = z.infer<typeof ToolVerifyEmailResponse>;

/** `POST /v1/tools/extract-emails`. */
export const ToolExtractEmailsRequest = z.object({
  domain: z.string().trim().min(3).max(253),
  turnstileToken,
});
export type ToolExtractEmailsRequest = z.infer<typeof ToolExtractEmailsRequest>;

export const ToolExtractEmailsResponse = z.object({
  domain: z.string(),
  /**
   * `done`: the site was read. `blocked`: robots.txt keeps nvokebot out.
   * `refused`: the site refuses our servers. `js_only`: a JavaScript app with
   * nothing in its HTML. `failed`: the site did not answer. `opted_out`: the
   * domain asked not to be collected.
   */
  status: z.enum(['done', 'blocked', 'refused', 'js_only', 'failed', 'opted_out']),
  /** Generic role addresses (info@, sales@) on the company's own domain. */
  emails: z.array(z.object({ address: z.string(), sourceUrl: z.string().nullable() })),
  /** Addresses of people found on the site. Shown only after signing up. */
  hiddenPersonal: z.number().int().min(0),
  /** True when the answer came from a crawl within the last weeks. */
  cached: z.boolean(),
});
export type ToolExtractEmailsResponse = z.infer<typeof ToolExtractEmailsResponse>;

/** `POST /v1/tools/email-auth`. */
export const ToolEmailAuthRequest = z.object({
  domain: z.string().trim().min(3).max(253),
});
export type ToolEmailAuthRequest = z.infer<typeof ToolEmailAuthRequest>;

const Grade = z.enum(['pass', 'warn', 'fail']);

export const ToolEmailAuthResponse = z.object({
  domain: z.string(),
  mx: z.object({ grade: Grade, hosts: z.array(z.string()), notes: z.array(z.string()) }),
  spf: z.object({
    grade: Grade,
    record: z.string().nullable(),
    /** The `all` qualifier: `-all`, `~all`, `?all`, `+all`, or null when missing. */
    all: z.string().nullable(),
    /** DNS lookups the record costs, includes followed. More than 10 breaks SPF. */
    lookups: z.number().int().min(0),
    notes: z.array(z.string()),
  }),
  dmarc: z.object({
    grade: Grade,
    record: z.string().nullable(),
    policy: z.enum(['none', 'quarantine', 'reject']).nullable(),
    notes: z.array(z.string()),
  }),
  dkim: z.object({
    grade: Grade,
    /** Selectors among the common ones that publish a key. DKIM has no index, so absence proves nothing. */
    selectors: z.array(z.string()),
    notes: z.array(z.string()),
  }),
});
export type ToolEmailAuthResponse = z.infer<typeof ToolEmailAuthResponse>;

/** `POST /v1/tools/find-email`. */
export const ToolFindEmailRequest = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(80),
  domain: z.string().trim().min(3).max(253),
  turnstileToken,
});
export type ToolFindEmailRequest = z.infer<typeof ToolFindEmailRequest>;

export const ToolFindEmailResponse = z.object({
  domain: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  /**
   * `found`: the mail server accepted the address and refused a made up one.
   * `catch_all`: the server accepts any address, so `email` is the best
   * guess. `unconfirmed`: the server was not asked (free probe budget used
   * up) or gave no clear answer; `email` is the best guess. `not_found`:
   * the server refused every likely address. `no_mail`: the domain takes no
   * mail. `opted_out`: the domain or the address asked not to be collected.
   */
  status: z.enum(['found', 'catch_all', 'unconfirmed', 'not_found', 'no_mail', 'opted_out']),
  /** The one address for the name asked about, or null. Never anyone else's. */
  email: z.string().nullable(),
  /** The format of `email`, like `first.last`. */
  pattern: z.string().nullable(),
  /** `domain`: the format was learned from addresses at this domain. `common`: the most common formats. */
  patternSource: z.enum(['domain', 'common']),
  /** Likely addresses the mail server refused. */
  rejected: z.number().int().min(0),
  reason: z.string().nullable(),
  mxHost: z.string().nullable(),
  /** `mailbox`: the mail server was asked. `domain`: only DNS was checked; sign up for the full check. */
  depth: z.enum(['mailbox', 'domain']),
});
export type ToolFindEmailResponse = z.infer<typeof ToolFindEmailResponse>;

/** `POST /v1/tools/mx-lookup`. */
export const ToolMxLookupRequest = z.object({
  domain: z.string().trim().min(3).max(253),
});
export type ToolMxLookupRequest = z.infer<typeof ToolMxLookupRequest>;

export const ToolMxLookupResponse = z.object({
  domain: z.string(),
  /** `ok`: MX records found. `implicit`: no MX, mail goes to the domain's own address. `none`, `null_mx`: no mail. `dns_error`: DNS did not answer. */
  status: z.enum(['ok', 'implicit', 'none', 'null_mx', 'dns_error']),
  records: z.array(z.object({ host: z.string(), priority: z.number().int() })),
  provider: z.object({
    /** Like `Google Workspace` or `Microsoft 365`. `Self hosted` when the mail server sits on the domain itself. */
    name: z.string().nullable(),
    /** `mailbox`: hosts the mailboxes. `gateway`: a filter in front of them. `forwarding`: forwards mail elsewhere. */
    kind: z.enum(['mailbox', 'gateway', 'forwarding', 'self_hosted', 'unknown']),
  }),
});
export type ToolMxLookupResponse = z.infer<typeof ToolMxLookupResponse>;

/** `POST /v1/tools/catch-all`. */
export const ToolCatchAllRequest = z.object({
  domain: z.string().trim().min(3).max(253),
  turnstileToken,
});
export type ToolCatchAllRequest = z.infer<typeof ToolCatchAllRequest>;

export const ToolCatchAllResponse = z.object({
  domain: z.string(),
  /**
   * `catch_all`: the server accepted a made up address. `not_catch_all`: it
   * refused one. `unknown`: it gave no clear answer, or was not asked
   * (`depth: domain`). `no_mail`: the domain takes no mail. `opted_out`: the
   * domain asked not to be checked.
   */
  status: z.enum(['catch_all', 'not_catch_all', 'unknown', 'no_mail', 'opted_out']),
  reason: z.string().nullable(),
  mxHost: z.string().nullable(),
  depth: z.enum(['mailbox', 'domain']),
  /** True when the answer came from a check within the last day. */
  cached: z.boolean(),
});
export type ToolCatchAllResponse = z.infer<typeof ToolCatchAllResponse>;

/** `POST /v1/tools/disposable`. */
export const ToolDisposableRequest = z.object({
  /** An address or a bare domain. */
  input: z.string().trim().min(3).max(320),
});
export type ToolDisposableRequest = z.infer<typeof ToolDisposableRequest>;

export const ToolDisposableResponse = z.object({
  input: z.string(),
  domain: z.string(),
  /**
   * `disposable`: a throwaway mail service. `free`: a free mailbox provider
   * like Gmail. `business`: a domain of its own. `typo`: a misspelled big
   * provider. `no_mail`: the domain takes no mail. `invalid`: not an address
   * or a domain.
   */
  verdict: z.enum(['disposable', 'free', 'business', 'typo', 'no_mail', 'invalid']),
  /** Why it is disposable: the domain is on the list, or its mail server belongs to a listed service. */
  listed: z.enum(['domain', 'mx']).nullable(),
  mx: z.object({
    status: z.enum(['ok', 'implicit', 'none', 'null_mx', 'parked', 'dns_error']),
    hosts: z.array(z.string()),
  }),
});
export type ToolDisposableResponse = z.infer<typeof ToolDisposableResponse>;
