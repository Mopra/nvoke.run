import type { Metadata } from 'next';
import { DisposableChecker } from '@/components/site/tools/disposable-checker';
import { StatusPill } from '@/components/site/tools/status-pill';
import { ToolPage, type ToolFaq, type ToolStep, type ToolTerm } from '@/components/site/tools/tool-page';
import { toolOpenGraph } from '@/lib/tools';

const title = 'Disposable email checker';
const description =
  'Check if an email address or domain is a disposable, throwaway service. Matched against thousands of known domains and their mail servers. Free, no sign-up.';

export const metadata: Metadata = {
  title: 'Disposable email checker: spot temporary and throwaway addresses',
  description,
  alternates: { canonical: '/tools/disposable-email-checker' },
  openGraph: toolOpenGraph('Disposable email checker', description, '/tools/disposable-email-checker'),
};

const STEPS: ToolStep[] = [
  {
    title: 'The list',
    body: 'The domain and every parent domain against the open disposable domain list the nvoke verifier uses, thousands of entries.',
  },
  {
    title: 'The mail server',
    body: 'A new throwaway domain still points at a known throwaway mail server. We check the MX host’s own domain against the same list.',
  },
  {
    title: 'The rest',
    body: 'Misspelled big providers (gmial.com), free mailbox providers and domains with no working mail server.',
  },
];

const TERMS: ToolTerm[] = [
  {
    term: <StatusPill tone="bad">Disposable</StatusPill>,
    meaning: 'A throwaway service, or a domain whose mail goes to one. The address stops working within hours or days.',
  },
  {
    term: <StatusPill tone="info">Free provider</StatusPill>,
    meaning: 'Gmail, Outlook.com, Yahoo and the like. Real and lasting, but a person’s own mailbox, not a company’s.',
  },
  {
    term: <StatusPill tone="good">Not disposable</StatusPill>,
    meaning: 'A domain of its own with a working mail server. Whether one mailbox exists is the verifier’s job.',
  },
  {
    term: <StatusPill tone="bad">Typo</StatusPill>,
    meaning: 'A misspelled big provider like gmial.com or hotmial.com. Mail bounces or reaches a stranger.',
  },
  {
    term: <StatusPill tone="bad">No mail</StatusPill>,
    meaning: 'No MX records, a null MX or a parked domain. Nothing arrives.',
  },
];

const FAQ: ToolFaq[] = [
  {
    q: 'What is a disposable email address?',
    a: 'An address from a service that hands out inboxes for minutes or days, with no sign-up. People use them to get past a sign-up form without giving their real address.',
  },
  {
    q: 'Why block disposable emails?',
    a: 'They inflate sign-up numbers, burn free trials and bounce later, which hurts your sending reputation. Nobody reads them a week on.',
  },
  {
    q: 'How do you catch new throwaway domains?',
    a: 'New domains appear daily, faster than any list. But they usually point at the same few mail servers, so we check the MX host against the list too.',
  },
  {
    q: 'Do you contact the mail server?',
    a: 'No. This checker reads lists and public DNS only. To ask the mail server if a mailbox exists, use the email verifier.',
  },
  {
    q: 'Is there a limit?',
    a: '30 checks per network an hour, shared with the MX lookup. For bulk checks, sign up: nvoke drops disposable addresses from every list it builds.',
  },
];

export default function DisposableEmailCheckerPage() {
  return (
    <ToolPage
      slug="disposable-email-checker"
      title={title}
      intro="Paste an address or a domain. We check it against the throwaway lists and its mail servers."
      widget={<DisposableChecker />}
      stepsIntro="Lists and DNS only. Nothing reaches the mail server."
      steps={STEPS}
      termsTitle="What the results mean"
      terms={TERMS}
      faq={FAQ}
    />
  );
}
