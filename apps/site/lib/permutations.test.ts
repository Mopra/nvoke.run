import { describe, expect, it } from 'vitest';
import { permutations, permutationsCsv } from './permutations';

describe('permutations', () => {
  it('lists the common formats first, each address once', () => {
    const rows = permutations({ first: 'Anna', last: 'Berg', domain: 'Acme.com' });
    expect(rows.slice(0, 4).map((r) => r.address)).toEqual(['anna@acme.com', 'anna.berg@acme.com', 'annaberg@acme.com', 'aberg@acme.com']);
    expect(new Set(rows.map((r) => r.address)).size).toBe(rows.length);
    expect(rows.some((r) => r.format.includes('m'))).toBe(false);
  });

  it('spells letters both ways and joins particles', () => {
    const rows = permutations({ first: 'Søren', last: 'van der Müller', domain: 'acme.dk' }).map((r) => r.address);
    expect(rows).toContain('soren.vandermuller@acme.dk');
    expect(rows).toContain('soren.muller@acme.dk');
    expect(rows).toContain('soeren.vandermueller@acme.dk');
  });

  it('adds middle name forms and writes a CSV', () => {
    const rows = permutations({ first: 'Anna', middle: 'Maria', last: 'Berg', domain: 'acme.com' });
    expect(rows.map((r) => r.address)).toContain('anna.m.berg@acme.com');
    expect(permutationsCsv(rows.slice(0, 1))).toBe('email,format\nanna@acme.com,first\n');
  });

  it('gives first@ alone without a last name', () => {
    expect(permutations({ first: 'Anna', last: '', domain: 'acme.com' })).toEqual([{ address: 'anna@acme.com', format: 'first' }]);
  });
});
