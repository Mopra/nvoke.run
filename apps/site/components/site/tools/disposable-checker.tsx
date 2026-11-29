'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ToolDisposableResponse } from '@nvoke/shared';
import { ERROR_COPY, postTool, shareInUrl } from './api';
import { DisposableDemo } from './demos';
import { useElapsed } from './displays';
import { ResultCta } from './result-cta';
import type { Lamp } from './screen';
import { Announce, ToolForm } from './tool-form';
import { VerdictDisplay, verdictRunning, type VerdictChannel } from './verdict-display';

type Phase =
  | { kind: 'idle' }
  | { kind: 'checking'; input: string; startedAt: number }
  | { kind: 'done'; result: ToolDisposableResponse }
  | { kind: 'error'; message: string };

type Verdict = ToolDisposableResponse['verdict'];

const BAD_INPUT = 'Enter an email address or a domain, like name@example.com or example.com.';

const VERDICT: Record<Verdict, { label: string; lamp: Lamp; provider: string }> = {
  disposable: { label: 'Disposable', lamp: 'bad', provider: 'Throwaway' },
  free: { label: 'Free provider', lamp: 'info', provider: 'Free mail' },
  business: { label: 'Not disposable', lamp: 'good', provider: 'Own domain' },
  typo: { label: 'Typo', lamp: 'bad', provider: 'Misspelled' },
  no_mail: { label: 'No mail', lamp: 'bad', provider: 'None' },
  invalid: { label: 'Not valid', lamp: 'bad', provider: 'None' },
};

function explain(r: ToolDisposableResponse): string {
  switch (r.verdict) {
    case 'disposable':
      return r.listed === 'mx'
        ? `${r.domain} is not on the list itself, but its mail goes to a known throwaway service. Treat it as disposable.`
        : `${r.domain} is a throwaway mail service. Addresses there stop working within hours or days, and nobody reads them later.`;
    case 'free':
      return `${r.domain} is a free mailbox provider. The address is real and lasting, but it belongs to a person, not a company.`;
    case 'business':
      return `${r.domain} is not a known throwaway service and has a working mail server. Whether this one mailbox exists is the verifier’s job.`;
    case 'typo':
      return `${r.domain} looks like a typo of a big mail provider. Mail there bounces or reaches a stranger.`;
    case 'no_mail':
      return `${r.domain} has no working mail server. Nothing sent there arrives.`;
    case 'invalid':
      return 'That is neither an email address nor a domain.';
  }
}

function channels(r: ToolDisposableResponse): VerdictChannel[] {
  const v = VERDICT[r.verdict];
  const listed: VerdictChannel =
    r.verdict === 'disposable'
      ? { name: 'List', lamp: 'bad', value: r.listed === 'mx' ? 'Via MX' : 'Listed' }
      : r.verdict === 'invalid' || r.verdict === 'typo'
        ? { name: 'List', lamp: 'off', value: 'Skipped' }
        : { name: 'List', lamp: 'good', value: 'Clean' };
  const mxOk = r.mx.status === 'ok' || r.mx.status === 'implicit';
  const mx: VerdictChannel =
    r.verdict === 'invalid' || r.verdict === 'typo'
      ? { name: 'MX', lamp: 'off', value: 'Skipped' }
      : r.mx.status === 'dns_error'
        ? { name: 'MX', lamp: 'warn', value: 'No answer' }
        : { name: 'MX', lamp: mxOk ? 'good' : 'bad', value: mxOk ? 'Found' : r.mx.status === 'parked' ? 'Parked' : 'None' };
  return [listed, mx, { name: 'Provider', lamp: v.lamp, value: v.provider }];
}

/** The disposable email checker: an address or a domain against the throwaway lists. No SMTP. */
export function DisposableChecker() {
  const params = useSearchParams();
  const [value, setValue] = useState(() => params.get('q') ?? '');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });

  async function check(raw: string) {
    const input = raw.trim().toLowerCase();
    if (input.length < 3 || /\s/.test(input) || !input.includes('.')) {
      setPhase({ kind: 'error', message: BAD_INPUT });
      return;
    }
    setValue(input);
    setPhase({ kind: 'checking', input, startedAt: Date.now() });
    const res = await postTool('/v1/tools/disposable', { input }, ToolDisposableResponse);
    if (res.ok) {
      setPhase({ kind: 'done', result: res.data });
      shareInUrl('q', input);
    } else {
      setPhase({ kind: 'error', message: res.error === 'invalid' ? BAD_INPUT : ERROR_COPY[res.error] });
    }
  }

  useEffect(() => {
    const initial = params.get('q');
    if (!initial) return;
    // A timer, so Strict Mode's double effect cancels the first run.
    const timer = setTimeout(() => void check(initial), 0);
    return () => clearTimeout(timer);
    // Runs once, for a shared link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-10">
      <ToolForm
        label="Email address or domain"
        placeholder="name@example.com"
        type="domain"
        value={value}
        onChange={(v) => {
          setValue(v);
          if (phase.kind === 'error') setPhase({ kind: 'idle' });
        }}
        onSubmit={() => void check(value)}
        busy={phase.kind === 'checking'}
        submitLabel="Check"
        busyLabel="Checking"
        hint="Lists and DNS only. We never contact the mail server."
        error={phase.kind === 'error' ? phase.message : null}
      />
      {phase.kind === 'checking' ? (
        <Running input={phase.input} startedAt={phase.startedAt} />
      ) : phase.kind === 'done' ? (
        <DisposableResult result={phase.result} />
      ) : (
        <DisposableDemo />
      )}
    </div>
  );
}

function Running({ input, startedAt }: { input: string; startedAt: number }) {
  const ms = useElapsed(startedAt, 100);
  return (
    <>
      <Announce>Checking {input}.</Announce>
      <VerdictDisplay view={verdictRunning(input, ms, ['List', 'MX', 'Provider'], { busyWord: 'Checking' })} hidden />
    </>
  );
}

function DisposableResult({ result }: { result: ToolDisposableResponse }) {
  const v = VERDICT[result.verdict];
  const text = explain(result);
  return (
    <div className="flex flex-col gap-8">
      <Announce>
        {result.input}: {v.label}. {text}
      </Announce>
      <VerdictDisplay
        hidden
        view={{
          lamp: v.lamp,
          mode: 'Result',
          meta: result.mx.hosts[0],
          subject: result.input,
          verdict: v.label,
          channels: channels(result),
        }}
      />
      <div className="flex flex-col gap-3">
        <p className="text-lede text-pretty">{text}</p>
        {result.verdict === 'business' || result.verdict === 'free' ? (
          <p className="text-[15px] text-pretty text-muted-foreground">
            {result.input.includes('@') ? (
              <Link href={`/tools/email-verifier?${new URLSearchParams({ email: result.input }).toString()}`} className="text-foreground underline underline-offset-4">
                Ask the mail server if this mailbox exists
              </Link>
            ) : (
              <Link href={`/tools/catch-all-checker?domain=${encodeURIComponent(result.domain)}`} className="text-foreground underline underline-offset-4">
                Check if this domain accepts any address
              </Link>
            )}
            .
          </p>
        ) : null}
      </div>
      <ResultCta
        tool="disposable-email-checker"
        title={result.verdict === 'business' ? 'Not throwaway. Is it real?' : 'Keep throwaways out of your list.'}
        body="nvoke drops disposable and broken addresses and asks the mail server about every one it hands you."
      />
    </div>
  );
}
