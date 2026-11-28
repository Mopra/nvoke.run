// The email format pages' endpoints (docs/spec/email-format-pages.md), in the Tools group.

import { EmailFormatIndexResponse, EmailFormatParams, EmailFormatResponse } from '../seo-email-formats.ts';
import type { Endpoint } from './types.ts';

export const emailFormatEndpoints: Endpoint[] = [
  {
    id: 'listEmailFormats',
    method: 'GET',
    path: '/v1/email-formats',
    group: 'Tools',
    summary: 'List company email formats',
    description:
      'Every domain with a public email format page on nvoke.run/email-format, best evidence first: the pattern most of its people’s addresses follow, written for the placeholder Jane Doe, and how many addresses back it. Patterns and counts only, never a person’s address.',
    auth: 'public',
    status: 200,
    response: EmailFormatIndexResponse,
    errors: ['rate_limited'],
  },
  {
    id: 'getEmailFormat',
    method: 'GET',
    path: '/v1/email-formats/:domain',
    group: 'Tools',
    summary: 'Get one company’s email format',
    description:
      'The email format of one domain: the dominant pattern and its share, other patterns seen, the generic inboxes its site publishes, the mail provider from MX and whether the server accepts any address. 404 when the evidence is too thin or the domain opted out.',
    auth: 'public',
    params: EmailFormatParams,
    status: 200,
    response: EmailFormatResponse,
    errors: ['not_found', 'rate_limited'],
  },
];
