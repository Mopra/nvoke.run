// The lead list endpoints of the catalog: public counts behind nvoke.run/leads.

import { LeadListParams, LeadListResponse, LeadListsResponse } from '../lead-lists.ts';
import type { Endpoint } from './types.ts';

export const leadListEndpoints: Endpoint[] = [
  {
    id: 'leadListsIndex',
    method: 'GET',
    path: '/v1/lead-lists',
    group: 'Meta',
    summary: 'Trade and city lead lists with enough data',
    description:
      'Every trade and city pair with a page on nvoke.run/leads, best data first: how many businesses with a website nvoke has found there on OpenStreetMap, how many publish an email and how many have a verified address. Aggregates across all searches, no addresses. Business data © OpenStreetMap contributors (ODbL).',
    auth: 'public',
    status: 200,
    response: LeadListsResponse,
    errors: ['rate_limited'],
  },
  {
    id: 'leadList',
    method: 'GET',
    path: '/v1/lead-lists/:trade/:city',
    group: 'Meta',
    summary: 'One trade in one city: counts and a sample',
    description:
      'The counts for one trade in one city, up to 10 business names with their website domain, the most common mail providers and links to related lists. `not_found` below the page threshold. Never an email address, a person or a phone number. Business data © OpenStreetMap contributors (ODbL).',
    auth: 'public',
    params: LeadListParams,
    status: 200,
    response: LeadListResponse,
    errors: ['not_found', 'rate_limited'],
  },
];
