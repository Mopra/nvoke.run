import type { Metadata } from 'next';
import { CatchAllChecker } from '@/components/site/tools/catch-all-checker';
import { StatusPill } from '@/components/site/tools/status-pill';
import { ToolPage, type ToolFaq, type ToolStep, type ToolTerm } from '@/components/site/tools/tool-page';
import { toolOpenGraph } from '@/lib/tools';

const title = 'Catch-all checker';
const description =
  'Check if a domain accepts email for any address. nvoke asks the mail server about a made up address and hangs up before anything is sent. Free, no sign-up.';

export const metadata: Metadata = {
  title: 'Catch-all email checker: does a domain accept any address?',
  description,
  alternates: { canonical: '/tools/catch-all-checker' },
  openGraph: toolOpenGraph('Catch-all checker', description, '/tools/catch-all-checker'),
};

const STEPS: ToolStep[] = [
  {
    title: 'DNS',
    body: 'The domain needs a mail server. None, a null MX or a parked domain, and there is nothing to ask.',
  },
  {
    title: 'A made up address',
    body: 'We ask the mail server about a random address nobody has, like nvoke-4f2a9c-nx@. Then we hang up. No message is sent.',
  },
  {
    title: 'The verdict',
    body: 'Accepted: the domain is catch-all. Refused: the server tells real mailboxes from fake ones. Answers are kept for a day.',
  },
];

const TERMS: ToolTerm[] = [
  {
    term: <StatusPill tone="info">Catch-all</StatusPill>,
    meaning: 'The server accepted an address that cannot exist. It says yes to any address, so a "valid" check there proves nothing.',
  },
  {
    term: <StatusPill tone="good">Not catch-all</StatusPill>,
    meaning: 'The server refused the made up address. A mailbox check on this domain is worth trusting.',
  },
  {
    term: <StatusPill tone="none">Could not tell</StatusPill>,
    meaning: 'The server would not answer clearly, or the free checks are used up for now. Often an anti spam wall.',
  },
  {
    term: <StatusPill tone="bad">No mail</StatusPill>,
    meaning: 'The domain has no working mail server. Nothing can be delivered there.',
  },
];

const FAQ: ToolFaq[] = [
  {
    q: 'What is a catch-all domain?',
    a: 'A domain whose mail server accepts mail for any address, real or not. Typos and made up names land in a shared inbox or vanish, instead of bouncing.',
  },
  {
    q: 'Why does catch-all matter for cold outreach?',
    a: 'Verifiers cannot confirm a single mailbox on a catch-all domain, because the server says yes to everything. A list full of catch-all addresses is a list of guesses, and some of them will never be read.',
  },
  {
    q: 'Does the check send an email?',
    a: 'No. We talk to the server the way a sending server would, name a made up recipient and quit before the message. Nothing lands in anyone’s inbox.',
  },
  {
    q: 'Can a domain be catch-all only sometimes?',
    a: 'Yes. Some gateways accept everything first and bounce later, and some servers change policy. We keep an answer for a day, then ask again.',
  },
  {
    q: 'Is there a limit?',
    a: '10 checks per network an hour and a daily cap for everyone. Mail server checks share a small budget with the email verifier and the email finder.',
  },
];

export default function CatchAllCheckerPage() {
  return (
    <ToolPage
      slug="catch-all-checker"
      title={title}
      intro="Does a domain take mail for any address? We ask its mail server about one that cannot exist."
      widget={<CatchAllChecker />}
      stepsIntro="One question to the mail server. Nothing gets sent."
      steps={STEPS}
      termsTitle="What the results mean"
      terms={TERMS}
      faq={FAQ}
    />
  );
}
