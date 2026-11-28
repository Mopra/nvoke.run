import { z } from 'zod';

/**
 * Public lead list pages (docs/spec/lead-list-pages.md): businesses nvoke
 * found on OpenStreetMap, counted per trade and city across every search.
 * Aggregates only. No email address, person or phone number, nothing about
 * who searched or when.
 */

const Slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64);

/** `GET /v1/lead-lists/:trade/:city` path parameters. */
export const LeadListParams = z.object({ trade: Slug, city: Slug });
export type LeadListParams = z.infer<typeof LeadListParams>;

/** One trade in one city that has enough businesses for a page. */
export const LeadListSummary = z.object({
  trade: z.string(),
  /** Plural display name, "Dentists". */
  tradeName: z.string(),
  /** Singular, lowercase, "dentist". */
  tradeSingular: z.string(),
  city: z.string(),
  cityName: z.string(),
  /** ISO 3166-1 alpha-2, uppercase. */
  country: z.string().length(2),
  countryName: z.string(),
  /** Distinct business domains with a website. */
  businesses: z.number().int().nonnegative(),
  /** Of those, how many publish an email address on their own site. */
  withEmail: z.number().int().nonnegative(),
  /** Of those, how many have an address the mail server confirmed. */
  verified: z.number().int().nonnegative(),
});
export type LeadListSummary = z.infer<typeof LeadListSummary>;

/** `GET /v1/lead-lists`: every page that qualifies, best data first. */
export const LeadListsResponse = z.object({
  lists: z.array(LeadListSummary),
  /** The fewest distinct businesses a page needs. */
  minBusinesses: z.number().int().positive(),
});
export type LeadListsResponse = z.infer<typeof LeadListsResponse>;

/** `GET /v1/lead-lists/:trade/:city`: one page. */
export const LeadListResponse = LeadListSummary.extend({
  /** Up to 10 businesses: the business name and its website domain, nothing else. */
  sample: z.array(z.object({ name: z.string(), domain: z.string() })),
  /** The most common mail providers among the businesses whose mail server nvoke asked. */
  providers: z.array(z.object({ name: z.string(), businesses: z.number().int().positive() })),
  /** How many businesses the provider counts are out of. */
  providersChecked: z.number().int().nonnegative(),
  /** The same trade in other cities, same country first. */
  sameTrade: z.array(LeadListSummary),
  /** Other trades in the same city. */
  sameCity: z.array(LeadListSummary),
});
export type LeadListResponse = z.infer<typeof LeadListResponse>;
