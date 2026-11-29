import type { Metadata } from 'next';
import { EmailFinder } from '@/components/site/tools/email-finder';
import { StatusPill } from '@/components/site/tools/status-pill';
import { ToolPage, type ToolFaq, type ToolStep, type ToolTerm } from '@/components/site/tools/tool-page';
import { toolOpenGraph } from '@/lib/tools';

const title = 'Email finder';
const description =
  'Find a person’s work email from their name and company domain. nvoke ranks the likely formats and asks the company’s mail server which one exists. Free, no sign-up.';

export const metadata: Metadata = {
  title: 'Email finder: find anyone’s work email by name and domain',
  description,
  alternates: { canonical: '/tools/email-finder' },
  openGraph: toolOpenGraph('Free email finder', description, '/tools/email-finder'),
};

const STEPS: ToolStep[] = [
  {
    title: 'Rank the formats',
    body: 'The company’s own format when nvoke has seen named addresses at the domain. Otherwise the most common ones: first@, first.last@, firstlast@, flast@.',
  },
  {
    title: 'Ask the mail server',
    body: 'One conversation with the company’s mail server. A made up address first, then the likely ones, most likely first. We hang up before anything is sent.',
  },
  {
    title: 'One answer',
    body: 'The address the server accepted, or the best guess when it says yes to everything. Only the person you typed, never their colleagues.',
  },
];

const TERMS: ToolTerm[] = [
  {
    term: <StatusPill tone="good">Found</StatusPill>,
    meaning: 'The mail server accepted this address and refused a made up one. It exists.',
  },
  {
    term: <StatusPill tone="info">Catch-all</StatusPill>,
    meaning: 'The server accepts any address, so nobody can confirm one from outside. You get the most likely address, marked as a guess.',
  },
  {
    term: <StatusPill tone="warn">Unconfirmed</StatusPill>,
    meaning: 'The free checks were used up, or the server gave no clear answer. You get the most likely address it did not refuse.',
  },
  {
    term: <StatusPill tone="bad">Not found</StatusPill>,
    meaning: 'The server refused every likely address. A nickname, an unusual format, or the person left.',
  },
  {
    term: 'Format source',
    meaning: 'Domain: learned from addresses nvoke has seen at that company. Common: the most used formats, in order, because the company’s own is not known yet.',
  },
];

const FAQ: ToolFaq[] = [
  {
    q: 'How does the email finder work?',
    a: 'It builds the likely addresses from the name and ranks them by the company’s known format or the most common formats. Then it asks the company’s mail server about them in one conversation, a made up address first so a server that says yes to everything is caught. It returns the one address the server accepted.',
  },
  {
    q: 'Does it send an email to the person?',
    a: 'No. The check stops at the step where a sending server names the recipient, and hangs up before any message. Nothing reaches anyone’s inbox.',
  },
  {
    q: 'Why do I get a guess instead of an address?',
    a: 'Two reasons. The domain is catch-all: its server accepts any address, so no outside check can tell the real one. Or the free mailbox checks are used up for today: then you get the ranked guess, marked unconfirmed. Signed in, nvoke checks every address.',
  },
  {
    q: 'Can I search Gmail or Outlook.com addresses?',
    a: 'No. A name at a free mail provider is a private mailbox, not a work address, and those servers do not answer honestly anyway. Use the company’s own domain.',
  },
  {
    q: 'Is there a limit?',
    a: '10 lookups per network an hour and a daily cap for everyone. Mailbox checks share a small budget with the email verifier and the catch-all checker, because mail servers punish anyone who asks too often.',
  },
  {
    q: 'Can someone stop being found?',
    a: 'Yes. An address or a whole domain opted out on nvoke.run/opt-out is never checked or returned again, here or in the app.',
  },
];

export default function EmailFinderPage() {
  return (
    <ToolPage
      slug="email-finder"
      title={title}
      intro="A name and a company domain. We rank the likely addresses and ask the company’s mail server which one exists."
      widget={<EmailFinder />}
      stepsIntro="Three steps. Nothing gets sent."
      steps={STEPS}
      termsTitle="What the results mean"
      terms={TERMS}
      faq={FAQ}
    />
  );
}
