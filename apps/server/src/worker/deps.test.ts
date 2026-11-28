import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SiteFetcher } from '../leads/crawl.js';
import type { FetchLike } from '../leads/http.js';
import { RateLimiter } from '../leads/limits.js';
import { RobotsCache } from '../leads/robots.js';
import { workerCrawlDeps, workerFetch } from './deps.js';

// A service on the VPS's loopback that a crawled site must never reach.
let hits = 0;
let server: http.Server;
let port: number;

beforeAll(async () => {
  server = http.createServer((_req, res) => {
    hits++;
    res.end('internal');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

const internal = () => [`http://127.0.0.1:${port}/admin`, 'http://10.0.0.1:43200/', 'http://169.254.169.254/latest/meta-data/'];

describe('worker fetch', () => {
  it('refuses private addresses outright', async () => {
    const fetch = workerFetch();
    for (const url of internal()) await expect(fetch(url)).rejects.toThrow('private address');
    expect(hits).toBe(0);
  });

  it('refuses a crawled site that redirects to a private address, on every hop', async () => {
    for (const target of internal()) {
      const guarded = workerFetch();
      // The public site answers with a redirect; every other hop goes through the worker's guarded fetch.
      const fetch: FetchLike = async (input, init) =>
        new URL(String(input)).hostname === 'shop.test' ? new Response(null, { status: 302, headers: { location: target } }) : guarded(input, init);
      const limiter = new RateLimiter(0);
      const deps = { ...workerCrawlDeps(limiter, fetch), robots: new RobotsCache({ fetch: async () => new Response('', { status: 404 }), limiter }) };
      const page = await new SiteFetcher(deps, 1_000_000).get('http://shop.test/');
      expect(page.kind).toBe('error');
      expect(page.error).toBe('private address');
    }
    expect(hits).toBe(0);
  });

  it('guards the robots.txt fetch of the crawl too', async () => {
    const limiter = new RateLimiter(0);
    const rules = await workerCrawlDeps(limiter).robots.rulesFor(`http://127.0.0.1:${port}/`);
    expect(rules.source).toBe('unreachable');
    expect(hits).toBe(0);
  });
});
