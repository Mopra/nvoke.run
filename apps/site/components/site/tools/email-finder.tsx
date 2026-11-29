'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ToolFindEmailResponse } from '@nvoke/shared';
import { cleanDomain, DOMAIN } from '@/lib/domain';
import { ERROR_COPY, postTool, shareParamsInUrl } from './api';
import { CopyButton } from './copy-button';
import { FinderDemo } from './demos';
import { useElapsed } from './displays';
import { NameForm, type NameFields } from './name-form';
import { ResultCta } from './result-cta';
import type { Lamp } from './screen';
import { Announce } from './tool-form';
import { useTurnstile } from './turnstile';
import { VerdictDisplay, verdictRunning, type VerdictChannel } from './verdict-display';

type Phase =
  | { kind: 'idle' }
  | { kind: 'finding'; subject: string; startedAt: number }
  | { kind: 'done'; result: ToolFindEmailResponse }
  | { kind: 'error'; message: string };

type Status = ToolFindEmailResponse['status'];

const BAD_INPUT = 'Enter a first name, a last name and the company’s domain, like company.com.';
const WEBMAIL_DOMAIN = /^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|aol|gmx|proton|protonmail|yandex|mail)\.(com|net|[a-z]{2}|co\.[a-z]{2})$/;
const WEBMAIL = 'Enter the company’s own domain. Gmail and other free mail hold private addresses, not work ones.';

const VERDICT: Record<Status, { lamp: Lamp; server: string; serverLamp: Lamp }> = {
  found: { lamp: 'good', server: 'Confirmed', serverLamp: 'good' },
  catch_all: { lamp: 'info', server: 'Says yes', serverLamp: 'info' },
  unconfirmed: { lamp: 'warn', server: 'Not asked', serverLamp: 'off' },
  not_found: { lamp: 'bad', server: 'Refused', serverLamp: 'bad' },
  no_mail: { lamp: 'bad', server: 'No mail', serverLamp: 'bad' },
  opted_out: { lamp: 'none', server: 'Skipped', serverLamp: 'off' },
};

const NO_MAIL: Record<string, string> = {
  no_mx: 'has no mail server. Nobody receives mail there.',
  null_mx: 'says outright that it takes no email.',
  parked_domain: 'is parked. Nobody reads mail there.',
  typo_domain: 'looks like a typo of a big mail provider.',
  disposable: 'is a throwaway mail service.',
};

function explain(r: ToolFindEmailResponse): string {
  const format =
    r.patternSource === 'domain'
      ? `The format comes from addresses nvoke has seen at ${r.domain}.`
      : `nvoke has not seen this company’s format, so this is the most common one.`;
  switch (r.status) {
    case 'found':
      return 'The mail server confirmed this mailbox and refused a made up address, so its yes means something.';
    case 'catch_all':
      return `${r.domain} accepts mail for any address, so nobody can confirm a mailbox from the outside. ${format}`;
    case 'unconfirmed':
      return r.depth === 'domain'
        ? `The free mailbox checks are used up for now, so this is the most likely address, not a confirmed one. ${format}`
        : `The mail server would not give a clear answer. This is the most likely address it did not refuse. ${format}`;
    case 'not_found':
      return `The mail server refused the ${r.rejected} most likely ${r.rejected === 1 ? 'address' : 'addresses'}. The person may use a nickname or another format, or not work there.`;
    case 'no_mail':
      return `${r.domain} ${NO_MAIL[r.reason ?? ''] ?? 'takes no email.'}`;
    case 'opted_out':
      return 'This domain or this person asked not to be collected by nvoke, so we do not look.';
  }
}

function cta(r: ToolFindEmailResponse): { title: string; body: string } {
  if (r.status === 'unconfirmed' && r.depth === 'domain') {
    return { title: 'Sign up for the full check.', body: 'With an account, nvoke asks the mail server about every address it finds for you.' };
  }
  if (r.status === 'found') {
    return {
      title: 'One found. nvoke finds the whole team.',
      body: 'Name your market. nvoke finds the companies, the people who decide and an address for each that passes this check.',
    };
  }
  return {
    title: 'Stop guessing one name at a time.',
    body: 'nvoke reads each company’s website for its people and checks every address before you see it.',
  };
}

/** The email finder: a name and a domain in, one address out, asked of its mail server. */
export function EmailFinder() {
  const params = useSearchParams();
  const [value, setValue] = useState<NameFields>(() => ({
    first: params.get('first') ?? '',
    last: params.get('last') ?? '',
    domain: params.get('domain') ?? '',
  }));
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const turnstile = useTurnstile();

  async function find(input: NameFields) {
    const first = input.first.trim();
    const last = input.last.trim();
    const domain = cleanDomain(input.domain);
    if (!first || !last || !DOMAIN.test(domain)) {
      setPhase({ kind: 'error', message: BAD_INPUT });
      return;
    }
    if (WEBMAIL_DOMAIN.test(domain)) {
      setPhase({ kind: 'error', message: WEBMAIL });
      return;
    }
    setValue({ first, last, domain });
    setPhase({ kind: 'finding', subject: `${first} ${last}, ${domain}`, startedAt: Date.now() });
    const turnstileToken = await turnstile.getToken();
    const res = await postTool('/v1/tools/find-email', { firstName: first, lastName: last, domain, turnstileToken }, ToolFindEmailResponse, 45_000);
    turnstile.reset();
    if (res.ok) {
      setPhase({ kind: 'done', result: res.data });
      shareParamsInUrl({ first, last, domain });
    } else {
      setPhase({ kind: 'error', message: res.error === 'invalid' ? BAD_INPUT : ERROR_COPY[res.error] });
    }
  }

  useEffect(() => {
    const first = params.get('first');
    const last = params.get('last');
    const domain = params.get('domain');
    if (!first || !last || !domain) return;
    // A timer, so Strict Mode's double effect cancels the first run.
    const timer = setTimeout(() => void find({ first, last, domain }), 0);
    return () => clearTimeout(timer);
    // Runs once, for a shared link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-10">
      <NameForm
        value={value}
        onChange={(v) => {
          setValue(v);
          if (phase.kind === 'error') setPhase({ kind: 'idle' });
        }}
        onSubmit={() => void find(value)}
        busy={phase.kind === 'finding'}
        submitLabel="Find email"
        busyLabel="Finding"
        hint="We ask the company’s mail server and hang up before anything is sent."
        error={phase.kind === 'error' ? phase.message : null}
      >
        {turnstile.widget}
      </NameForm>
      {phase.kind === 'finding' ? (
        <Running subject={phase.subject} startedAt={phase.startedAt} />
      ) : phase.kind === 'done' ? (
        <FinderResult result={phase.result} />
      ) : (
        <FinderDemo />
      )}
    </div>
  );
}

function Running({ subject, startedAt }: { subject: string; startedAt: number }) {
  const ms = useElapsed(startedAt, 100);
  return (
    <>
      <Announce>Finding the address of {subject}.</Announce>
      <VerdictDisplay view={verdictRunning(subject, ms, ['Format', 'Source', 'Server'], { busyWord: 'Finding' })} hidden />
    </>
  );
}

function FinderResult({ result }: { result: ToolFindEmailResponse }) {
  const v = VERDICT[result.status];
  const next = cta(result);
  const text = explain(result);
  const server: VerdictChannel =
    result.status === 'unconfirmed' && result.depth === 'mailbox'
      ? { name: 'Server', lamp: 'warn', value: 'Unclear' }
      : { name: 'Server', lamp: v.serverLamp, value: v.server };
  const word = { not_found: 'Not found', no_mail: 'No mail', opted_out: 'Opted out' } as Partial<Record<Status, string>>;
  const subject = `${result.firstName} ${result.lastName}, ${result.domain}`;
  const permutatorHref = `/tools/email-permutator?${new URLSearchParams({ first: result.firstName, last: result.lastName, domain: result.domain }).toString()}`;
  return (
    <div className="flex flex-col gap-8">
      <Announce>
        {subject}: {result.email ?? word[result.status]}. {text}
      </Announce>
      <VerdictDisplay
        hidden
        view={{
          lamp: v.lamp,
          mode: 'Result',
          meta: result.mxHost ?? undefined,
          subject,
          verdict: result.email ?? word[result.status] ?? '',
          channels: [
            { name: 'Format', lamp: result.pattern ? 'good' : 'off', value: result.pattern ?? 'None' },
            { name: 'Source', lamp: result.patternSource === 'domain' ? 'good' : 'none', value: result.patternSource === 'domain' ? 'Domain' : 'Common' },
            server,
          ],
        }}
      />
      <div className="flex flex-col gap-4">
        <p className="text-lede text-pretty">{text}</p>
        {result.status === 'unconfirmed' && result.depth === 'domain' ? (
          <p className="flex items-center gap-2.5 text-[15px] text-pretty text-muted-foreground">
            <span aria-hidden="true" className="led bg-chart-2" />
            Ranked guess, mailbox not checked. Sign up for the full check.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-3">
          {result.email ? <CopyButton text={result.email} label="Copy address" /> : null}
          {result.email && result.status !== 'found' ? (
            <Link
              href={`/tools/email-verifier?${new URLSearchParams({ email: result.email }).toString()}`}
              className="key inline-flex h-10 items-center bg-secondary px-6 font-mono text-[12.5px] font-medium tracking-[0.07em] text-secondary-foreground uppercase outline-none hover:brightness-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              Verify it
            </Link>
          ) : null}
          {result.status === 'not_found' || result.status === 'catch_all' || result.status === 'unconfirmed' ? (
            <Link
              href={permutatorHref}
              className="key inline-flex h-10 items-center bg-secondary px-6 font-mono text-[12.5px] font-medium tracking-[0.07em] text-secondary-foreground uppercase outline-none hover:brightness-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              Every format
            </Link>
          ) : null}
        </div>
      </div>
      <ResultCta tool="email-finder" title={next.title} body={next.body} />
    </div>
  );
}
