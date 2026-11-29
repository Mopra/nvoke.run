import { describe, expect, it } from 'vitest';
import { afterAuthPath, PREFILL_MAX, prefillFromParams, prefillPath } from './entry';

describe('afterAuthPath', () => {
  it('lands on /app with nothing to carry', () => {
    expect(afterAuthPath({})).toBe('/app');
  });

  it('carries a lead list page’s trade and city into /app', () => {
    expect(afterAuthPath({ trade: 'dentists', city: 'Aarhus' })).toBe('/app?trade=dentists&city=Aarhus');
  });

  it('keeps utm tags and takes the first of a repeated param', () => {
    expect(afterAuthPath({ utm_source: 'leads', city: ['Berlin', 'Paris'] })).toBe('/app?utm_source=leads&city=Berlin');
  });

  it('leaves Clerk’s own params behind', () => {
    expect(afterAuthPath({ trade: 'roofers', __clerk_status: 'verified', sign_up_force_redirect_url: '/x' })).toBe(
      '/app?trade=roofers',
    );
  });

  it('follows a redirect_url inside the web app, as a path', () => {
    expect(afterAuthPath({ redirect_url: 'https://nvoke.run/app/new?kind=web' })).toBe('/app/new?kind=web');
    expect(afterAuthPath({ redirect_url: '/app/searches/s1' })).toBe('/app/searches/s1');
  });

  it('ignores a redirect_url that leaves the web app', () => {
    expect(afterAuthPath({ redirect_url: 'https://evil.example/pricing', trade: 'dentists' })).toBe('/app?trade=dentists');
    expect(afterAuthPath({ redirect_url: 'https://nvoke.run/pricing' })).toBe('/app');
    expect(afterAuthPath({ redirect_url: '/application' })).toBe('/app');
  });
});

describe('prefillFromParams', () => {
  it('is null without a trade or a city', () => {
    expect(prefillFromParams({ utm_source: 'x' })).toBeNull();
    expect(prefillFromParams({ trade: '  ', city: '' })).toBeNull();
  });

  it('reads the trade and the city, trimmed', () => {
    expect(prefillFromParams({ trade: ' dentists ', city: 'Aarhus' })).toEqual({ niche: 'dentists', location: 'Aarhus' });
    expect(prefillFromParams({ city: 'Lyon' })).toEqual({ niche: '', location: 'Lyon' });
  });

  it('clips a long value', () => {
    expect(prefillFromParams({ trade: 'x'.repeat(500) })?.niche).toHaveLength(PREFILL_MAX);
  });
});

describe('prefillPath', () => {
  it('opens the local form with the fields filled in', () => {
    expect(prefillPath({ niche: 'hair salons', location: 'New York' })).toBe('/app/new?kind=local&trade=hair+salons&city=New+York');
    expect(prefillPath({ niche: '', location: 'Oslo' })).toBe('/app/new?kind=local&city=Oslo');
  });
});
