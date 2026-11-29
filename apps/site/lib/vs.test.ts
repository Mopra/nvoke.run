import { describe, expect, it } from 'vitest';
import { ALTERNATIVES, ONE_LINE, TABLE_VOLUMES, cheapestAt, priceRows } from './alternatives';
import { COMPETITORS, SLUGS, nvokeQuote, quote } from './vs';

describe('vs quotes', () => {
  it('picks the cheapest plan that covers the credits', () => {
    expect(quote(COMPETITORS.hunter, 1_000, 'monthly')).toEqual({ plan: 'Starter', seats: 1, price: 49 });
    expect(quote(COMPETITORS.snov, 1_000, 'monthly')).toEqual({ plan: 'Pro S', seats: 1, price: 99 });
    expect(quote(COMPETITORS.neverbounce, 50_000, 'monthly')).toEqual({ plan: 'Growth 50k', seats: 1, price: 99 });
  });
  it('uses the free plan when it covers the need', () => {
    expect(quote(COMPETITORS.hunter, 40, 'annual')?.price).toBe(0);
  });
  it('adds Apollo seats, honouring the Organization minimum', () => {
    expect(quote(COMPETITORS.apollo, 5_000, 'annual')).toEqual({ plan: 'Basic', seats: 2, price: 98 });
  });
  it('uses yearly credits when they differ from monthly', () => {
    expect(quote(COMPETITORS.rocketreach, 300, 'annual')).toEqual({ plan: 'Pro', seats: 1, price: 52 });
    expect(quote(COMPETITORS.rocketreach, 300, 'monthly')).toEqual({ plan: 'Ultimate', seats: 1, price: 169 });
  });
  it('falls back to monthly when a plan lists no yearly price', () => {
    expect(quote(COMPETITORS.skrapp, 2_000, 'annual')).toEqual({ plan: 'Professional 2K', seats: 1, price: 39 });
  });
  it('returns null above the published plans', () => {
    expect(quote(COMPETITORS.hunter, 100_000, 'monthly')).toBeNull();
    expect(nvokeQuote(200_000)).toBeNull();
  });
  it('never quotes a vendor without per-email prices', () => {
    expect(quote(COMPETITORS['seamless-ai'], 100, 'monthly')).toBeNull();
    expect(quote(COMPETITORS.kaspr, 100, 'monthly')).toBeNull();
  });
  it('quotes nvoke from the shared ladder', () => {
    expect(nvokeQuote(2_000)).toEqual({ plan: '2,500 a month', price: 19 });
  });
});

describe('competitor data', () => {
  it('has a record for every slug, dated and sourced', () => {
    for (const s of SLUGS) {
      const c = COMPETITORS[s];
      expect(c.slug).toBe(s);
      expect(c.readOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(c.source).toMatch(/^https:\/\//);
      expect(c.plans.length > 0 || Boolean(c.noQuote)).toBe(true);
    }
  });
});

describe('alternatives', () => {
  it('covers every competitor with two or three real options, never itself', () => {
    for (const s of SLUGS) {
      const a = ALTERNATIVES[s];
      expect(a.options.length).toBeGreaterThanOrEqual(2);
      expect(a.options.length).toBeLessThanOrEqual(3);
      expect(a.options).not.toContain(s);
      expect(ONE_LINE[s]).toBeTruthy();
    }
  });
  it('puts nvoke first in the price table, then the tool, then its options', () => {
    const rows = priceRows('hunter');
    expect(rows.map((r) => r.slug)).toEqual(['nvoke', 'hunter', ...ALTERNATIVES.hunter.options]);
    expect(rows[0]!.prices).toEqual(TABLE_VOLUMES.map((v) => nvokeQuote(v)!.price));
  });
  it('converts euro prices and works out the price per 1,000', () => {
    const hunter = priceRows('hunter')[1]!;
    expect(hunter.prices[0]).toBeCloseTo(49 * 1.15, 2);
    expect(hunter.perThousand[0]).toBeCloseTo(49 * 1.15, 2);
  });
  it('shows unpublished prices as null and still finds the cheapest', () => {
    const row = priceRows('seamless-ai')[1]!;
    expect(row.prices).toEqual([null, null]);
    expect(cheapestAt('seamless-ai', 1_000)?.slug).toBe('nvoke');
  });
});
