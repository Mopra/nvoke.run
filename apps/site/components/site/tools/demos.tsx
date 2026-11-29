'use client';

import { VerdictDemo, type VerdictSample } from './verdict-display';

/* Samples for the newer tools' screens, on their pages and the tools index. Made up companies and people. */

const FINDER: VerdictSample[] = [
  {
    subject: 'Anna Berg, northwind.studio',
    verdict: 'anna@northwind.studio',
    lamp: 'good',
    channels: [
      { name: 'Format', lamp: 'good', value: 'first' },
      { name: 'Source', lamp: 'good', value: 'Domain' },
      { name: 'Server', lamp: 'good', value: 'Confirmed' },
    ],
  },
  {
    subject: 'Tom Hale, kettleandco.io',
    verdict: 'tom.hale@kettleandco.io',
    lamp: 'info',
    channels: [
      { name: 'Format', lamp: 'good', value: 'first.last' },
      { name: 'Source', lamp: 'none', value: 'Common' },
      { name: 'Server', lamp: 'info', value: 'Says yes' },
    ],
  },
];

const PERMUTATOR: VerdictSample[] = [
  {
    subject: 'Anna Berg, northwind.studio',
    verdict: '21 addresses',
    lamp: 'good',
    channels: [
      { name: 'First', lamp: 'good', value: 'anna' },
      { name: 'Last', lamp: 'good', value: 'berg' },
      { name: 'Formats', lamp: 'good', value: '21' },
    ],
    lines: [
      { lamp: 'good', text: 'anna@northwind.studio', note: 'first' },
      { lamp: 'good', text: 'anna.berg@northwind.studio', note: 'first.last' },
      { lamp: 'good', text: 'annaberg@northwind.studio', note: 'firstlast' },
    ],
  },
  {
    subject: 'Søren Müller, harbordental.com',
    verdict: '57 addresses',
    lamp: 'good',
    channels: [
      { name: 'First', lamp: 'good', value: 'soren' },
      { name: 'Last', lamp: 'good', value: 'muller' },
      { name: 'Formats', lamp: 'good', value: '21' },
    ],
  },
];

const CATCH_ALL: VerdictSample[] = [
  {
    subject: 'kettleandco.io',
    verdict: 'Catch-all',
    lamp: 'info',
    channels: [
      { name: 'MX', lamp: 'good', value: 'Found' },
      { name: 'Server', lamp: 'good', value: 'Answered' },
      { name: 'Made up', lamp: 'info', value: 'Accepted' },
    ],
  },
  {
    subject: 'northwind.studio',
    verdict: 'Not catch-all',
    lamp: 'good',
    channels: [
      { name: 'MX', lamp: 'good', value: 'Found' },
      { name: 'Server', lamp: 'good', value: 'Answered' },
      { name: 'Made up', lamp: 'good', value: 'Refused' },
    ],
  },
];

const MX: VerdictSample[] = [
  {
    subject: 'northwind.studio',
    verdict: 'Google Workspace',
    lamp: 'good',
    channels: [
      { name: 'Records', lamp: 'good', value: '5' },
      { name: 'Kind', lamp: 'good', value: 'Mailbox' },
    ],
    lines: [
      { lamp: 'good', text: 'aspmx.l.google.com', note: 'Priority 1' },
      { lamp: 'good', text: 'alt1.aspmx.l.google.com', note: 'Priority 5' },
    ],
  },
  {
    subject: 'harbordental.com',
    verdict: 'Microsoft 365',
    lamp: 'good',
    channels: [
      { name: 'Records', lamp: 'good', value: '1' },
      { name: 'Kind', lamp: 'good', value: 'Mailbox' },
    ],
    lines: [{ lamp: 'good', text: 'harbordental-com.mail.protection.outlook.com', note: 'Priority 0' }],
  },
];

const DISPOSABLE: VerdictSample[] = [
  {
    subject: 'deals@mailinator.com',
    verdict: 'Disposable',
    lamp: 'bad',
    channels: [
      { name: 'List', lamp: 'bad', value: 'Listed' },
      { name: 'MX', lamp: 'good', value: 'Found' },
      { name: 'Provider', lamp: 'bad', value: 'Throwaway' },
    ],
  },
  {
    subject: 'hello@northwind.studio',
    verdict: 'Business',
    lamp: 'good',
    channels: [
      { name: 'List', lamp: 'good', value: 'Clean' },
      { name: 'MX', lamp: 'good', value: 'Found' },
      { name: 'Provider', lamp: 'good', value: 'Own domain' },
    ],
  },
];

export function FinderDemo({ compact }: { compact?: boolean }) {
  return <VerdictDemo samples={FINDER} compact={compact} busyWord="Finding" />;
}

export function PermutatorDemo({ compact }: { compact?: boolean }) {
  return <VerdictDemo samples={PERMUTATOR} compact={compact} busyWord="Listing" />;
}

export function CatchAllDemo({ compact }: { compact?: boolean }) {
  return <VerdictDemo samples={CATCH_ALL} compact={compact} />;
}

export function MxDemo({ compact }: { compact?: boolean }) {
  return <VerdictDemo samples={MX} compact={compact} busyWord="Reading" />;
}

export function DisposableDemo({ compact }: { compact?: boolean }) {
  return <VerdictDemo samples={DISPOSABLE} compact={compact} busyWord="Checking" />;
}
