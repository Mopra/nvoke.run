import { describe, expect, it } from 'vitest';
import { formatFor, isMature, patternExample, providerFor, type Evidence } from './email-formats.js';

const at = (month: string) => new Date(`${month}-15T00:00:00Z`);
const ev = (address: string, firstName: string, lastName: string, seen = '2026-10'): Evidence => ({
  address,
  firstName,
  lastName,
  seenAt: at(seen),
});

describe('formatFor', () => {
  it('finds the dominant pattern, its share and the other patterns', () => {
    const f = formatFor('acme.dk', [
      ev('anna.berg@acme.dk', 'Anna', 'Berg'),
      ev('soren.holm@acme.dk', 'Søren', 'Holm', '2026-11'),
      ev('eva.sand@acme.dk', 'Eva', 'Sand'),
      ev('jkrogh@acme.dk', 'Jens', 'Krogh'),
      ev('xyz@acme.dk', 'Ole', 'Lund'),
    ]);
    expect(f).toEqual({
      domain: 'acme.dk',
      pattern: 'first.last',
      support: 3,
      total: 5,
      share: 0.6,
      others: [{ pattern: 'flast', count: 1 }],
      lastSeen: '2026-11',
    });
    expect(isMature(f!)).toBe(false);
  });

  it('counts an address once across searches and ignores other domains', () => {
    const f = formatFor('acme.dk', [
      ev('anna.berg@acme.dk', 'Anna', 'Berg'),
      ev('anna.berg@acme.dk', 'Anna', 'Berg', '2026-11'),
      ev('eva.sand@acme.dk', 'Eva', 'Sand'),
      ev('ole.lund@acme.dk', 'Ole', 'Lund'),
      ev('per.dahl@other.dk', 'Per', 'Dahl'),
    ]);
    expect(f).toMatchObject({ support: 3, total: 3, share: 1, lastSeen: '2026-11' });
    expect(isMature(f!)).toBe(true);
  });

  it('needs three addresses and two in three', () => {
    const two = formatFor('acme.dk', [ev('anna.berg@acme.dk', 'Anna', 'Berg'), ev('eva.sand@acme.dk', 'Eva', 'Sand')]);
    expect(isMature(two!)).toBe(false);
    expect(formatFor('acme.dk', [ev('xyz@acme.dk', 'Ole', 'Lund')])).toBeNull();
  });
});

describe('patternExample and providerFor', () => {
  it('writes the pattern for Jane Doe', () => {
    expect(patternExample('first.last', 'stripe.com')).toBe('jane.doe@stripe.com');
    expect(patternExample('flast', 'stripe.com')).toBe('jdoe@stripe.com');
    expect(patternExample('first', 'stripe.com')).toBe('jane@stripe.com');
  });

  it('names the provider behind the MX host', () => {
    expect(providerFor('aspmx.l.google.com.', 'acme.dk')).toEqual({ name: 'Google Workspace', mxDomain: 'google.com' });
    expect(providerFor('acme-dk.mail.protection.outlook.com', 'acme.dk').name).toBe('Microsoft 365');
    expect(providerFor('mx.acme.dk', 'acme.dk').name).toBe('Own mail server');
    expect(providerFor('mx1.example.net', 'acme.dk')).toEqual({ name: 'example.net', mxDomain: 'example.net' });
  });
});
