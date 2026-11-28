import { describe, expect, it } from 'vitest';
import { cityForAddress, cityForSearchLocation } from './cities.js';
import { buildIndex, isBusinessName, MIN_BUSINESSES, providerName, type CompanyRow } from './lists.js';
import { tradeBySlug, tradeForCategory, tradeForNiche } from './trades.js';

const row = (over: Partial<CompanyRow> & { domain: string }): CompanyRow => ({
  name: `${over.domain.split('.')[0]} Dental`,
  category: 'amenity=dentist',
  location: 'North Lincoln Avenue 1, 60613 Chicago',
  kind: 'icp',
  niche: null,
  searchLocation: null,
  hasEmail: false,
  verified: false,
  mxHost: null,
  ...over,
});

const many = (n: number, over: Partial<CompanyRow> = {}, prefix = 'd') =>
  Array.from({ length: n }, (_, i) => row({ domain: `${prefix}${i}.com`, ...over }));

describe('cities', () => {
  it('reads the city from the last part of an OSM address', () => {
    expect(cityForAddress('North Lincoln Avenue 3864, 60613 Chicago')?.slug).toBe('chicago');
    expect(cityForAddress('M1 4FH Manchester')?.slug).toBe('manchester');
    expect(cityForAddress('Vej 1, 8000 Århus')?.slug).toBe('aarhus');
    expect(cityForAddress('Hauptstraße 1, 80331 München')?.slug).toBe('munich');
    expect(cityForAddress('Atlantic Ave 1, 11217 Brooklyn')?.slug).toBe('new-york');
  });

  it('checks the postcode against the city', () => {
    expect(cityForAddress('Congress St 1, 04101 Portland')).toBeUndefined();
    expect(cityForAddress('SW Main St 1, 97204 Portland')?.slug).toBe('portland');
    expect(cityForAddress('Elm St 1, 03101 Manchester')).toBeUndefined();
  });

  it('skips addresses without a known city', () => {
    expect(cityForAddress('Collier Road Northwest 857')).toBeUndefined();
    expect(cityForAddress('60618')).toBeUndefined();
    expect(cityForAddress(null)).toBeUndefined();
    expect(cityForAddress('Main St 1, West New York')).toBeUndefined();
  });

  it('reads the city a local search asked for', () => {
    expect(cityForSearchLocation('Austin, TX')?.slug).toBe('austin');
    expect(cityForSearchLocation('København')?.slug).toBe('copenhagen');
    expect(cityForSearchLocation('Nowhere')).toBeUndefined();
  });
});

describe('trades', () => {
  it('maps OSM tags and niches', () => {
    expect(tradeForCategory('amenity=dentist')?.slug).toBe('dentists');
    expect(tradeForCategory('craft=roofer')?.slug).toBe('roofers');
    expect(tradeForCategory('food')).toBeUndefined();
    expect(tradeForNiche('dentists')?.slug).toBe('dentists');
    expect(tradeForNiche('Emergency dental clinic')?.slug).toBe('dentists');
    expect(tradeForNiche('roofing companies')?.slug).toBe('roofers');
    expect(tradeForNiche('barbers')?.slug).toBe('hair-salons');
    expect(tradeForNiche('saas founders')).toBeUndefined();
  });
});

describe('isBusinessName', () => {
  const dentists = tradeBySlug('dentists')!;
  it('keeps business names and drops people', () => {
    expect(isBusinessName('Lovejoy Dental', dentists)).toBe(true);
    expect(isBusinessName('Center City Orthodontics', dentists)).toBe(true);
    expect(isBusinessName('Mojgan Rostamian', dentists)).toBe(false);
    expect(isBusinessName('Jay P. Malmquist', dentists)).toBe(false);
    expect(isBusinessName('Dr. Smith Dental', dentists)).toBe(false);
    expect(isBusinessName('Jane Doe DDS', dentists)).toBe(false);
  });
});

describe('providerName', () => {
  it('names the big providers', () => {
    expect(providerName('aspmx.l.google.com')).toBe('Google Workspace');
    expect(providerName('acme-com.mail.protection.outlook.com')).toBe('Microsoft 365');
    expect(providerName('mx.zoho.com')).toBe('Zoho Mail');
    expect(providerName('mx.unknown-host.example')).toBe('Other');
  });
});

describe('buildIndex', () => {
  const none = () => false;

  it('needs enough businesses and emails for a page', () => {
    const few = buildIndex(many(MIN_BUSINESSES - 1, { hasEmail: true }), none);
    expect(few.lists).toEqual([]);
    const noEmail = buildIndex(many(MIN_BUSINESSES, { hasEmail: false }), none);
    expect(noEmail.lists).toEqual([]);
    const ok = buildIndex(many(MIN_BUSINESSES, { hasEmail: true }), none);
    expect(ok.lists).toHaveLength(1);
    expect(ok.lists[0]).toMatchObject({ trade: 'dentists', city: 'chicago', country: 'US', businesses: 10, withEmail: 10, verified: 0 });
  });

  it('counts a domain once across searches and merges what its rows found', () => {
    const rows = [...many(10), row({ domain: 'd0.com', hasEmail: true, verified: true }), row({ domain: 'd1.com', hasEmail: true }), row({ domain: 'd2.com', hasEmail: true })];
    const { lists } = buildIndex(rows, none);
    expect(lists[0]).toMatchObject({ businesses: 10, withEmail: 3, verified: 1 });
  });

  it('leaves out suppressed domains', () => {
    const { lists } = buildIndex(many(10, { hasEmail: true }), (d) => d === 'd3.com');
    expect(lists).toEqual([]);
  });

  it('falls back to the niche and location of a local search', () => {
    const rows = many(10, { category: null, location: null, kind: 'local', niche: 'roofing companies', searchLocation: 'Manchester', hasEmail: true });
    const { lists } = buildIndex(rows, none);
    expect(lists[0]).toMatchObject({ trade: 'roofers', city: 'manchester', country: 'GB' });
    // An icp search's own words are never read.
    expect(buildIndex(rows.map((r) => ({ ...r, kind: 'icp' })), none).lists).toEqual([]);
  });

  it('shows business names and domains only, and only names that read as a business', () => {
    const rows = [...many(10, { hasEmail: true }), row({ domain: 'person.com', name: 'Mojgan Rostamian', hasEmail: true })];
    const page = buildIndex(rows, none).pages.get('dentists/chicago')!;
    expect(page.businesses).toBe(11);
    expect(page.sample).toHaveLength(10);
    expect(page.sample.every((s) => Object.keys(s).sort().join() === 'domain,name')).toBe(true);
    expect(page.sample.map((s) => s.name)).not.toContain('Mojgan Rostamian');
  });

  it('counts providers above the floor and links related lists', () => {
    const rows = [
      ...many(10, { hasEmail: true, mxHost: 'aspmx.l.google.com' }),
      ...many(10, { hasEmail: true, location: 'SW Main St 1, 97204 Portland' }, 'p'),
      ...many(10, { hasEmail: true, category: 'amenity=restaurant', name: 'Taco Restaurant' }, 'r'),
    ];
    const { lists, pages } = buildIndex(rows, none);
    expect(lists).toHaveLength(3);
    const chicago = pages.get('dentists/chicago')!;
    expect(chicago.providers).toEqual([{ name: 'Google Workspace', businesses: 10 }]);
    expect(chicago.providersChecked).toBe(10);
    expect(chicago.sameTrade.map((s) => s.city)).toEqual(['portland']);
    expect(chicago.sameCity.map((s) => s.trade)).toEqual(['restaurants']);
    expect(pages.get('dentists/portland')!.providers).toEqual([]);
  });

  it('never carries an email address or phone number', () => {
    const page = buildIndex(many(12, { hasEmail: true }), none).pages.get('dentists/chicago')!;
    expect(JSON.stringify(page)).not.toMatch(/@|\+\d/);
  });
});
