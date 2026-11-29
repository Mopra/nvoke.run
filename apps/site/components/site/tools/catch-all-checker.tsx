'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ToolCatchAllResponse } from '@nvoke/shared';
import { cleanDomain, DOMAIN } from '@/lib/domain';
import { ERROR_COPY, postTool, shareInUrl } from './api';
import { CatchAllDemo } from './demos';
import { useElapsed } from './displays';
import { ResultCta } from './result-cta';
import type { Lamp } from './screen';
import { Announce, ToolForm } from './tool-form';
import { useTurnstile } from './turnstile';
import { VerdictDisplay, verdictRunning, type VerdictChannel } from './verdict-display';

type Phase =
  | { kind: 'idle' }
  | { kind: 'checking'; domain: string; startedAt: number }
  | { kind: 'done'; result: ToolCatchAllResponse }
  | { kind: 'error'; message: string };

type Status = ToolCatchAllResponse['status'];

const BAD_DOMAIN = 'Enter a domain, like example.com.';

const VERDICT: Record<Status, { label: string; lamp: Lamp }> = {
  catch_all: { label: 'Catch-all', lamp: 'info' },
  not_catch_all: { label: 'Not catch-all', lamp: 'good' },
  unknown: { label: 'Could not tell', lamp: 'none' },
  no_mail: { label: 'No mail', lamp: 'bad' },
  opted_out: { label: 'Opted out', lamp: 'none' },
};

const NO_MAIL: Record<string, string> = {
  no_mx: 'has no mail server.',
  null_mx: 'says outright that it takes no email.',
  parked_domain: 'is parked. Nobody reads mail there.',
  typo_domain: 'looks like a typo of a big mail provider.',
  disposable: 'is a throwaway mail service.',
};

function explain(r: ToolCatchAllResponse): string {
  switch (r.status) {
    case 'catch_all':
      return `${r.domain} accepted a made up address. It says yes to any address, so a "deliverable" answer for one of its addresses proves nothing. Mail to a wrong address may vanish without a bounce.`;
    case 'not_catch_all':
      return `${r.domain} refused a made up address. Its mail server tells real mailboxes from fake ones, so a mailbox check there is worth trusting.`;
    case 'unknown':
      return r.depth === 'domain'
        ? 'The domain takes mail, but the free mail server checks are used up for now. Sign up for the full check.'
        : 'The mail server would not give a clear answer, often an anti spam wall or "try later". Try again in an hour.';
    case 'no_mail':
      return `${r.domain} ${NO_MAIL[r.reason ?? ''] ?? 'takes no email.'}`;
    case 'opted_out':
      return 'This domain asked not to be checked by nvoke.';
  }
}

function channels(r: ToolCatchAllResponse): VerdictChannel[] {
  const mx: VerdictChannel = r.status === 'no_mail' ? { name: 'MX', lamp: 'bad', value: 'None' } : r.status === 'opted_out' ? { name: 'MX', lamp: 'off', value: 'Skipped' } : { name: 'MX', lamp: 'good', value: 'Found' };
  const asked = r.depth === 'mailbox';
  const server: VerdictChannel = asked
    ? { name: 'Server', lamp: r.status === 'unknown' ? 'warn' : 'good', value: r.status === 'unknown' ? 'Unclear' : 'Answered' }
    : { name: 'Server', lamp: 'off', value: 'Not asked' };
  const madeUp: VerdictChannel =
    r.status === 'catch_all'
      ? { name: 'Made up', lamp: 'info', value: 'Accepted' }
      : r.status === 'not_catch_all'
        ? { name: 'Made up', lamp: 'good', value: 'Refused' }
        : { name: 'Made up', lamp: 'off', value: 'No answer' };
  return [mx, server, madeUp];
}

/** The catch-all checker: asks a domain's mail server about one made up address. */
export function CatchAllChecker() {
  const params = useSearchParams();
  const [value, setValue] = useState(() => params.get('domain') ?? '');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const turnstile = useTurnstile();

  async function check(raw: string) {
    const domain = cleanDomain(raw);
    if (!DOMAIN.test(domain)) {
      setPhase({ kind: 'error', message: BAD_DOMAIN });
      return;
    }
    setValue(domain);
    setPhase({ kind: 'checking', domain, startedAt: Date.now() });
    const turnstileToken = await turnstile.getToken();
    const res = await postTool('/v1/tools/catch-all', { domain, turnstileToken }, ToolCatchAllResponse, 30_000);
    turnstile.reset();
    if (res.ok) {
      setPhase({ kind: 'done', result: res.data });
      shareInUrl('domain', domain);
    } else {
      setPhase({ kind: 'error', message: res.error === 'invalid' ? BAD_DOMAIN : ERROR_COPY[res.error] });
    }
  }

  useEffect(() => {
    const initial = params.get('domain');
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
        label="Domain"
        placeholder="example.com"
        type="domain"
        value={value}
        onChange={(v) => {
          setValue(v);
          if (phase.kind === 'error') setPhase({ kind: 'idle' });
        }}
        onSubmit={() => void check(value)}
        busy={phase.kind === 'checking'}
        submitLabel="Check"
        busyLabel="Asking"
        hint="A domain or an email address. We ask about a made up address and hang up before anything is sent."
        error={phase.kind === 'error' ? phase.message : null}
      >
        {turnstile.widget}
      </ToolForm>
      {phase.kind === 'checking' ? (
        <Running domain={phase.domain} startedAt={phase.startedAt} />
      ) : phase.kind === 'done' ? (
        <CatchAllResult result={phase.result} />
      ) : (
        <CatchAllDemo />
      )}
    </div>
  );
}

function Running({ domain, startedAt }: { domain: string; startedAt: number }) {
  const ms = useElapsed(startedAt, 100);
  return (
    <>
      <Announce>Asking the mail server of {domain} about a made up address.</Announce>
      <VerdictDisplay view={verdictRunning(domain, ms, ['MX', 'Server', 'Made up'])} hidden />
    </>
  );
}

function CatchAllResult({ result }: { result: ToolCatchAllResponse }) {
  const v = VERDICT[result.status];
  const text = explain(result);
  return (
    <div className="flex flex-col gap-8">
      <Announce>
        {result.domain}: {v.label}. {text}
      </Announce>
      <VerdictDisplay
        hidden
        view={{
          lamp: v.lamp,
          mode: 'Result',
          meta: result.cached ? 'Checked today' : (result.mxHost ?? undefined),
          subject: result.domain,
          verdict: v.label,
          channels: channels(result),
        }}
      />
      <div className="flex flex-col gap-3">
        <p className="text-lede text-pretty">{text}</p>
        {result.status === 'catch_all' ? (
          <p className="text-[15px] text-pretty text-muted-foreground">
            On a catch-all domain the format matters most.{' '}
            <Link href="/tools/email-finder" className="text-foreground underline underline-offset-4">
              The email finder
            </Link>{' '}
            ranks a person’s address by the format the company uses.
          </p>
        ) : null}
        {result.status === 'unknown' && result.depth === 'domain' ? (
          <p className="flex items-center gap-2.5 text-[15px] text-pretty text-muted-foreground">
            <span aria-hidden="true" className="led bg-chart-2" />
            Domain checked, mail server not asked. Sign up for the full check.
          </p>
        ) : null}
      </div>
      <ResultCta
        tool="catch-all-checker"
        title={result.status === 'catch_all' ? 'Catch-all? Then the source matters.' : 'Now check the addresses themselves.'}
        body="nvoke takes addresses from the company’s own website, asks the mail server about each one and marks catch-all domains for you."
      />
    </div>
  );
}
