export const site = {
  name: 'nvoke',
  tagline: 'Find companies. Get emails that work.',
  description:
    'nvoke finds companies, reads their own websites and checks every email with the mail server. In your browser, nothing to install, and as nvoke Desktop for Windows, macOS and Linux.',
  url: process.env['NEXT_PUBLIC_SITE_URL'] ?? 'https://nvoke.run',
  botUserAgent: 'nvokebot/1.0 (+https://nvoke.run/bot)',
  email: {
    hello: 'hello@nvoke.run',
    privacy: 'privacy@nvoke.run',
    bot: 'bot@nvoke.run',
  },
  // The company behind nvoke, named only on the legal pages. Marketing copy
  // says "nvoke" and nothing else. Fields left as null are not shown.
  company: {
    legalName: 'Pradsgaard Labs',
    cvr: 'DK46156153' as string | null,
    address: 'Bogfinkevej 2, 7400 Herning' as string | null,
    country: 'Denmark',
  },
};

export const nav = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/agents', label: 'Agents' },
  { href: '/docs', label: 'Docs' },
];

export const footerNav = [
  {
    label: 'Product',
    links: [
      { href: '/pricing', label: 'Pricing' },
      { href: '/app', label: 'Open the app' },
      { href: '/download', label: 'nvoke Desktop' },
      { href: '/tools', label: 'Free tools' },
      { href: '/email-format', label: 'Email formats' },
      { href: '/leads', label: 'Lead lists' },
      { href: '/email-format', label: 'Email formats' },
      { href: '/leads', label: 'Lead lists' },
      { href: '/vs', label: 'Comparisons' },
      { href: '/alternatives', label: 'Alternatives' },
      { href: '/alternatives', label: 'Alternatives' },
    ],
  },
  {
    label: 'Developers',
    links: [
      { href: '/agents', label: 'Agents' },
      { href: '/docs', label: 'Docs' },
      { href: '/bot', label: 'nvokebot' },
    ],
  },
  {
    label: 'Legal',
    links: [
      { href: '/privacy', label: 'Privacy' },
      { href: '/terms', label: 'Terms' },
      { href: '/opt-out', label: 'Opt out' },
    ],
  },
];
