'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { cleanDomain, DOMAIN } from '@/lib/domain';
import { permutations, permutationsCsv, type Permutation } from '@/lib/permutations';
import { shareParamsInUrl } from './api';
import { CopyButton, DownloadButton } from './copy-button';
import { PermutatorDemo } from './demos';
import { NameForm, type NameFields } from './name-form';
import { ResultCta } from './result-cta';
import { Announce } from './tool-form';
import { VerdictDisplay } from './verdict-display';

type Phase = { kind: 'idle' } | { kind: 'done'; input: Required<NameFields>; rows: Permutation[] } | { kind: 'error'; message: string };

const BAD_INPUT = 'Enter at least a first name and the company’s domain, like company.com.';

const keyClass =
  'key inline-flex h-10 items-center bg-secondary px-6 font-mono text-[12.5px] font-medium tracking-[0.07em] text-secondary-foreground uppercase outline-none hover:brightness-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/40';

/** The email permutator: every common address for a name, in the browser. Nothing is sent anywhere. */
export function EmailPermutator() {
  const params = useSearchParams();
  const [value, setValue] = useState<NameFields>(() => ({
    first: params.get('first') ?? '',
    middle: params.get('middle') ?? '',
    last: params.get('last') ?? '',
    domain: params.get('domain') ?? '',
  }));
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });

  function list(input: NameFields) {
    const domain = cleanDomain(input.domain);
    const clean = { first: input.first.trim(), middle: (input.middle ?? '').trim(), last: input.last.trim(), domain };
    const rows = DOMAIN.test(domain) ? permutations(clean) : [];
    if (rows.length === 0) {
      setPhase({ kind: 'error', message: BAD_INPUT });
      return;
    }
    setValue(clean);
    setPhase({ kind: 'done', input: clean, rows });
    shareParamsInUrl(Object.fromEntries(Object.entries(clean).filter(([, v]) => v)));
  }

  useEffect(() => {
    const first = params.get('first');
    const domain = params.get('domain');
    if (!first || !domain) return;
    const timer = setTimeout(() => list({ first, middle: params.get('middle') ?? '', last: params.get('last') ?? '', domain }), 0);
    return () => clearTimeout(timer);
    // Runs once, for a shared link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-10">
      <NameForm
        withMiddle
        value={value}
        onChange={(v) => {
          setValue(v);
          if (phase.kind === 'error') setPhase({ kind: 'idle' });
        }}
        onSubmit={() => list(value)}
        submitLabel="List addresses"
        hint="Runs in your browser. Nothing is sent anywhere."
        error={phase.kind === 'error' ? phase.message : null}
      />
      {phase.kind === 'done' ? <PermutatorResult input={phase.input} rows={phase.rows} /> : <PermutatorDemo />}
    </div>
  );
}

function PermutatorResult({ input, rows }: { input: Required<NameFields>; rows: Permutation[] }) {
  const name = [input.first, input.middle, input.last].filter(Boolean).join(' ');
  const subject = `${name}, ${input.domain}`;
  const first = rows.find((r) => r.format === 'first')?.address.split('@')[0] ?? '';
  const last = rows.find((r) => r.format === 'last')?.address.split('@')[0] ?? '';
  const formats = new Set(rows.map((r) => r.format)).size;
  const finderHref = `/tools/email-finder?${new URLSearchParams({ first: input.first, last: input.last, domain: input.domain }).toString()}`;
  const slug = input.domain.replace(/[^a-z0-9]+/g, '-');
  return (
    <div className="flex flex-col gap-8">
      <Announce>
        {rows.length} addresses for {subject}.
      </Announce>
      <VerdictDisplay
        hidden
        view={{
          lamp: 'good',
          mode: 'Result',
          meta: 'In your browser',
          subject,
          verdict: `${rows.length} ${rows.length === 1 ? 'address' : 'addresses'}`,
          channels: [
            { name: 'First', lamp: 'good', value: first || 'None' },
            { name: 'Last', lamp: last ? 'good' : 'off', value: last || 'None' },
            { name: 'Formats', lamp: 'good', value: String(formats) },
          ],
          lines: rows.slice(0, 3).map((r) => ({ lamp: 'good', text: r.address, note: r.format })),
        }}
      />
      <div className="flex flex-wrap gap-3">
        <CopyButton text={rows.map((r) => r.address).join('\n')} label="Copy all" />
        <DownloadButton text={permutationsCsv(rows)} filename={`emails-${slug}.csv`} label="Download CSV" />
        {input.last ? (
          <Link href={finderHref} className={keyClass}>
            Find which one works
          </Link>
        ) : null}
      </div>
      <div>
        <h2 className="cap text-muted-foreground">Most used formats first</h2>
        <ol className="mt-4 border-b">
          {rows.map((r) => (
            <li key={r.address} className="flex items-baseline justify-between gap-4 border-t py-2.5">
              <span className="min-w-0 font-mono text-[14px] break-all sm:text-[15px]">{r.address}</span>
              <span className="flex shrink-0 items-baseline gap-4">
                <span className="cap hidden text-muted-foreground sm:inline">{r.format}</span>
                <Link
                  href={`/tools/email-verifier?${new URLSearchParams({ email: r.address }).toString()}`}
                  className="cap text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40"
                  aria-label={`Verify ${r.address}`}
                >
                  Verify
                </Link>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <ResultCta
        tool="email-permutator"
        title="A list of guesses is not a list of leads."
        body="nvoke finds the people at each company and checks their addresses with the mail server, so only the one that works reaches you."
      />
    </div>
  );
}
