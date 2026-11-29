import type { Metadata } from 'next';
import { EmailPermutator } from '@/components/site/tools/email-permutator';
import { ToolPage, type ToolFaq, type ToolStep, type ToolTerm } from '@/components/site/tools/tool-page';
import { toolOpenGraph } from '@/lib/tools';

const title = 'Email permutator';
const description =
  'Every common email address format for a name and a company domain, most used first. Copy them all or download a CSV. Runs in your browser. Free, no sign-up.';

export const metadata: Metadata = {
  title: 'Email permutator: every address format for a name and domain',
  description,
  alternates: { canonical: '/tools/email-permutator' },
  openGraph: toolOpenGraph('Email permutator', description, '/tools/email-permutator'),
};

const STEPS: ToolStep[] = [
  {
    title: 'Clean the name',
    body: 'Lowercase, accents dropped, both spellings of ø, å, ü, ö and ä (soren and soeren). Particles joined: van der Berg gives vanderberg and berg.',
  },
  {
    title: 'Apply 21 formats',
    body: 'From first@ and first.last@ to lastf@ and fl@, plus six with a middle name. Most used first, the order the email finder ranks by.',
  },
  {
    title: 'Copy or check',
    body: 'Copy the list, download a CSV, or send any address to the verifier. Nothing leaves your browser.',
  },
];

const TERMS: ToolTerm[] = [
  { term: <span className="font-mono">first</span>, meaning: 'anna@. The most common format at small companies.' },
  { term: <span className="font-mono">first.last</span>, meaning: 'anna.berg@. The norm at larger companies.' },
  { term: <span className="font-mono">flast</span>, meaning: 'aberg@. Common in the US and in older IT setups.' },
  { term: <span className="font-mono">firstl</span>, meaning: 'annab@. Used where first names repeat.' },
  { term: <span className="font-mono">first.m.last</span>, meaning: 'anna.m.berg@. Only with a middle name, at companies with many people of the same name.' },
];

const FAQ: ToolFaq[] = [
  {
    q: 'What is an email permutator?',
    a: 'A list of every address a person could have at a company: their name in each common format at the company’s domain. You then find out which one is real.',
  },
  {
    q: 'Which format is most likely?',
    a: 'The list is in order. first@ leads at small companies, first.last@ at larger ones. If the company publishes any personal address, its format beats every guess.',
  },
  {
    q: 'How do I find out which one works?',
    a: 'Do not email all of them: bounces hurt your domain. Use the email finder, which asks the company’s mail server about the likely ones in one go, or check one address with the email verifier.',
  },
  {
    q: 'Is my input sent anywhere?',
    a: 'No. The list is built in your browser. Nothing is sent to nvoke or anyone else until you click Verify on an address.',
  },
  {
    q: 'Is there a limit?',
    a: 'None. It runs on your machine. The verifier and the finder it links to have hourly limits per network.',
  },
];

export default function EmailPermutatorPage() {
  return (
    <ToolPage
      slug="email-permutator"
      title={title}
      intro="Every common address for a name at a company, most used format first. Built in your browser."
      widget={<EmailPermutator />}
      stepsIntro="No server involved. The formats are the ones the finder ranks."
      steps={STEPS}
      termsTitle="The common formats"
      terms={TERMS}
      faq={FAQ}
    />
  );
}
