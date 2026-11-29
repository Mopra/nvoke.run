// Site-wide structured data: who nvoke is, who makes it, what it costs.
// Rendered once in the root layout so every page carries it.
import { pricing } from '@/lib/pricing';
import { site } from '@/lib/site';

/**
 * The parent company. exit1.dev, day3.app and nvoke.run describe it with this
 * exact node, word for word, so search engines and LLMs merge the three into
 * one entity. Change it on all three sites together, never on one alone.
 */
export const PRADSGAARD_LABS = {
  '@type': 'Organization',
  '@id': 'https://pradsgaardlabs.com/#organization',
  name: 'Pradsgaard Labs',
  legalName: 'Pradsgaard Labs EMV',
  url: 'https://pradsgaardlabs.com/',
  identifier: 'DK46156153',
  founder: { '@type': 'Person', name: 'Morten Pradsgaard' },
  address: { '@type': 'PostalAddress', addressCountry: 'DK' },
  sameAs: ['https://github.com/Mopra'],
  brand: [
    { '@type': 'Brand', name: 'exit1', url: 'https://exit1.dev' },
    { '@type': 'Brand', name: 'Day3', url: 'https://day3.app' },
    { '@type': 'Brand', name: 'nvoke', url: 'https://nvoke.run' },
  ],
} as const;

const PARENT_REF = { '@id': PRADSGAARD_LABS['@id'] };

/** nvoke's public source repository. */
export const GITHUB_REPO = 'https://github.com/Mopra/nvoke.run';

export const SITE_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    PRADSGAARD_LABS,
    {
      '@type': 'Organization',
      '@id': `${site.url}/#org`,
      name: site.name,
      url: site.url,
      logo: `${site.url}/icon.svg`,
      email: site.email.hello,
      parentOrganization: PARENT_REF,
    },
    {
      '@type': 'WebSite',
      '@id': `${site.url}/#site`,
      name: site.name,
      url: site.url,
      publisher: { '@id': `${site.url}/#org` },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${site.url}/#app`,
      name: site.name,
      url: site.url,
      description: site.description,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, Windows, macOS, Linux',
      publisher: PARENT_REF,
      sameAs: [GITHUB_REPO],
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: pricing.currency,
        lowPrice: pricing.free.price,
        highPrice: pricing.top.price,
        offerCount: pricing.tiers.length,
      },
    },
  ],
};
