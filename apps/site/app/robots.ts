import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';

// AI assistants recommend what their own crawlers can read, so their bots are
// named and allowed outright, the same as everyone else. Kept in step with
// the bots exit1.dev allows (docs/spec/seo.md).
const AI_BOTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'Bingbot',
];

const DISALLOW = ['/desktop/', '/app/'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: DISALLOW },
      { userAgent: AI_BOTS, allow: '/', disallow: DISALLOW },
    ],
    sitemap: new URL('/sitemap.xml', site.url).toString(),
  };
}
