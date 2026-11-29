'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ToolMxLookupResponse } from '@nvoke/shared';
import { cleanDomain, DOMAIN } from '@/lib/domain';
import { ERROR_COPY, postTool, shareInUrl } from './api';
import { MxDemo } from './demos';
import { useElapsed } from './displays';
import { ResultCta } from './result-cta';
import type { Lamp } from './screen';
import { Announce, ToolForm } from './tool-form';
import { VerdictDisplay, verdictRunning } from './verdict-display';

type Phase =
  | { kind: 'idle' }
  | { kind: 'checking'; domain: string; startedAt: number }
  | { kind: 'done'; result: ToolMxLookupResponse }
  | { kind: 'error'; message: string };

const BAD_DOMAIN = 'Enter a domain, like example.com.';

const KIND: Record<ToolMxLookupResponse['provider']['kind'], string> = {
  mailbox: 'Mailbox',
  gateway: 'Gateway',
  forwarding: 'Forwarding',
  self_hosted: 'Own server',
  unknown: 'Unknown',
};

function explain(r: ToolMxLookupResponse): string {
  switch (r.status) {
    case 'none':
      return `${r.domain} has no MX records and no address. It cannot receive mail.`;
    case 'null_mx':
      return `${r.domain} publishes a null MX record: it says outright that it takes no mail.`;
    case 'dns_error':
      return 'DNS did not answer. Try again in a minute.';
    case 'implicit':
      return `${r.domain} has no MX records, so mail goes to the domain’s own address. It works, but many senders see it as a misconfigured domain.`;
    case 'ok':
      break;
  }
  const { name, kind } = r.provider;
  if (kind === 'gateway') return `${name} filters mail before it reaches the mailboxes. The mailbox provider behind it does not show in DNS.`;
  if (kind === 'forwarding') return `${name} forwards mail for ${r.domain} to inboxes somewhere else.`;
  if (kind === 'self_hosted') return `${r.domain} runs its own mail server, or a host gave it a server under its own name.`;
  if (kind === 'unknown') return `The mail servers are not a provider we know by name. The records are below.`;
  return `${r.domain} gets its mail through ${name}.`;
}

/** The MX lookup: a domain's mail servers and who runs them. DNS only. */
export function MxLookup() {
  const params = useSearchParams();
  const [value, setValue] = useState(() => params.get('domain') ?? '');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });

  async function check(raw: string) {
    const domain = cleanDomain(raw);
    if (!DOMAIN.test(domain)) {
      setPhase({ kind: 'error', message: BAD_DOMAIN });
      return;
    }
    setValue(domain);
    setPhase({ kind: 'checking', domain, startedAt: Date.now() });
    const res = await postTool('/v1/tools/mx-lookup', { domain }, ToolMxLookupResponse);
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
        submitLabel="Look up"
        busyLabel="Reading DNS"
        hint="A domain or an email address. Public DNS only."
        error={phase.kind === 'error' ? phase.message : null}
      />
      {phase.kind === 'checking' ? (
        <Running domain={phase.domain} startedAt={phase.startedAt} />
      ) : phase.kind === 'done' ? (
        <MxResult result={phase.result} />
      ) : (
        <MxDemo />
      )}
    </div>
  );
}

function Running({ domain, startedAt }: { domain: string; startedAt: number }) {
  const ms = useElapsed(startedAt, 100);
  return (
    <>
      <Announce>Reading the MX records of {domain}.</Announce>
      <VerdictDisplay view={verdictRunning(domain, ms, ['Records', 'Kind'], { mode: 'Reading DNS', busyWord: 'Reading' })} hidden />
    </>
  );
}

function MxResult({ result }: { result: ToolMxLookupResponse }) {
  const ok = result.status === 'ok' || result.status === 'implicit';
  const lamp: Lamp = result.status === 'dns_error' ? 'warn' : ok ? (result.status === 'implicit' ? 'warn' : 'good') : 'bad';
  const verdict = ok ? (result.provider.name ?? 'Unknown provider') : result.status === 'dns_error' ? 'No answer' : 'No mail';
  const text = explain(result);
  return (
    <div className="flex flex-col gap-8">
      <Announce>
        {result.domain}: {verdict}. {text}
      </Announce>
      <VerdictDisplay
        hidden
        view={{
          lamp,
          mode: 'Result',
          meta: 'Public DNS',
          subject: result.domain,
          verdict,
          channels: [
            { name: 'Records', lamp: result.records.length > 0 ? 'good' : 'bad', value: String(result.records.length) },
            { name: 'Kind', lamp: ok ? 'good' : 'off', value: ok ? KIND[result.provider.kind] : 'None' },
          ],
          lines: result.records.map((r) => ({ lamp: 'good', text: r.host, note: `Priority ${r.priority}` })),
        }}
      />
      <div className="flex flex-col gap-3">
        <p className="text-lede text-pretty">{text}</p>
        {ok ? (
          <p className="text-[15px] text-pretty text-muted-foreground">
            Next:{' '}
            <Link href={`/tools/catch-all-checker?domain=${encodeURIComponent(result.domain)}`} className="text-foreground underline underline-offset-4">
              does it accept any address
            </Link>
            , or{' '}
            <Link href={`/tools/spf-dmarc-checker?domain=${encodeURIComponent(result.domain)}`} className="text-foreground underline underline-offset-4">
              check its SPF and DMARC
            </Link>
            .
          </p>
        ) : null}
      </div>
      <ResultCta
        tool="mx-lookup"
        title="Knowing the mail server is step one."
        body="nvoke finds the companies in your market, reads their websites and asks each mail server which addresses are real."
      />
    </div>
  );
}
