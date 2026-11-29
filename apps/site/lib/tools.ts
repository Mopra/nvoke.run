/** The free tools on nvoke.run/tools. No sign-in, rate limited per network. */
export type ToolSlug =
  | 'email-verifier'
  | 'email-finder'
  | 'email-permutator'
  | 'website-email-extractor'
  | 'catch-all-checker'
  | 'mx-lookup'
  | 'disposable-email-checker'
  | 'spf-dmarc-checker';

export type Tool = {
  slug: ToolSlug;
  href: `/tools/${ToolSlug}`;
  /** Page and card title. */
  name: string;
  /** Label in the row of tool links. */
  short: string;
  /** One line for the card and the index. */
  description: string;
};

export const tools: Tool[] = [
  {
    slug: 'email-verifier',
    href: '/tools/email-verifier',
    name: 'Email verifier',
    short: 'Email verifier',
    description: 'Ask the mail server if an address exists. Nothing gets sent.',
  },
  {
    slug: 'email-finder',
    href: '/tools/email-finder',
    name: 'Email finder',
    short: 'Email finder',
    description: 'A name and a company domain in, the work address out, checked with its mail server.',
  },
  {
    slug: 'email-permutator',
    href: '/tools/email-permutator',
    name: 'Email permutator',
    short: 'Permutator',
    description: 'Every common address format for a name and a domain. Copy them or download a CSV.',
  },
  {
    slug: 'website-email-extractor',
    href: '/tools/website-email-extractor',
    name: 'Website email extractor',
    short: 'Email extractor',
    description: 'Read a company’s website and list the email addresses it publishes.',
  },
  {
    slug: 'catch-all-checker',
    href: '/tools/catch-all-checker',
    name: 'Catch-all checker',
    short: 'Catch-all',
    description: 'Find out if a domain accepts mail for any address, real or made up.',
  },
  {
    slug: 'mx-lookup',
    href: '/tools/mx-lookup',
    name: 'MX lookup',
    short: 'MX lookup',
    description: 'A domain’s MX records and who runs its mail: Google, Microsoft, a gateway or its own server.',
  },
  {
    slug: 'disposable-email-checker',
    href: '/tools/disposable-email-checker',
    name: 'Disposable email checker',
    short: 'Disposable',
    description: 'Spot throwaway addresses and domains before they get into your list.',
  },
  {
    slug: 'spf-dmarc-checker',
    href: '/tools/spf-dmarc-checker',
    name: 'SPF and DMARC checker',
    short: 'SPF and DMARC',
    description: 'Grade a domain’s MX, SPF, DMARC and DKIM records in one go.',
  },
];

export function toolBySlug(slug: ToolSlug): Tool {
  const tool = tools.find((t) => t.slug === slug);
  if (!tool) throw new Error(`Unknown tool ${slug}`);
  return tool;
}

/** Sign-up link with the UTM tags the tool pages use. */
export function signUpHref(medium: 'tool_result' | 'tool_footer', campaign: ToolSlug | 'tools'): string {
  const q = new URLSearchParams({ utm_source: 'tools', utm_medium: medium, utm_campaign: campaign });
  return `/sign-up?${q.toString()}`;
}

/**
 * Open Graph for a tools page. A page that sets openGraph replaces the
 * layout's, so the site name and the shared image are repeated here.
 */
export function toolOpenGraph(title: string, description: string, url: string) {
  return {
    title,
    description,
    url,
    type: 'website' as const,
    siteName: 'nvoke',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'nvoke: Find companies. Get emails that work.' }],
  };
}
