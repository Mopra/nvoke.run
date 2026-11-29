import type { Metadata } from 'next';
import { MxLookup } from '@/components/site/tools/mx-lookup';
import { ToolPage, type ToolFaq, type ToolStep, type ToolTerm } from '@/components/site/tools/tool-page';
import { toolOpenGraph } from '@/lib/tools';

const title = 'MX lookup';
const description =
  'Look up a domain’s MX records and see who runs its email: Google Workspace, Microsoft 365, Zoho, Proton, a security gateway or its own server. Free, no sign-up.';

export const metadata: Metadata = {
  title: 'MX lookup: find a domain’s email provider and MX records',
  description,
  alternates: { canonical: '/tools/mx-lookup' },
  openGraph: toolOpenGraph('MX lookup', description, '/tools/mx-lookup'),
};

const STEPS: ToolStep[] = [
  {
    title: 'Read the MX records',
    body: 'Public DNS for the domain, sorted by priority. The lowest number gets mail first.',
  },
  {
    title: 'Fall back like a sender',
    body: 'No MX records? Senders deliver to the domain’s own address. A null MX means no mail at all.',
  },
  {
    title: 'Name the provider',
    body: 'From the host names of the first record: over 40 providers, gateways and forwarders, or the domain’s own server.',
  },
];

const TERMS: ToolTerm[] = [
  { term: 'Mailbox', meaning: 'The provider holds the mailboxes: Google Workspace, Microsoft 365, Zoho, Proton, Fastmail, a web host.' },
  {
    term: 'Gateway',
    meaning: 'A filter in front of the mailboxes, like Mimecast or Proofpoint. The mailbox provider behind it does not show in DNS.',
  },
  { term: 'Forwarding', meaning: 'A service that passes mail on to an inbox elsewhere, like Cloudflare Email Routing or ImprovMX.' },
  { term: 'Own server', meaning: 'The MX host sits on the domain itself: a self hosted server, or a host that names it after the domain.' },
  { term: 'Priority', meaning: 'Lower is preferred. Senders try the lowest first and the others when it does not answer.' },
];

const FAQ: ToolFaq[] = [
  {
    q: 'What is an MX record?',
    a: 'A DNS record that names the servers receiving email for a domain, each with a priority. Without one, and without an address on the domain itself, the domain cannot receive mail.',
  },
  {
    q: 'How do I find out who hosts a company’s email?',
    a: 'Look up its MX records. aspmx.l.google.com means Google Workspace, a host ending in mail.protection.outlook.com means Microsoft 365. This tool reads them for you and names over 40 providers.',
  },
  {
    q: 'Why does it say Mimecast or Proofpoint?',
    a: 'Those are security gateways. They receive and filter the mail, then pass it to the real mailboxes, which DNS does not reveal. Gateways also tend to hide whether a mailbox exists.',
  },
  {
    q: 'Why does the provider matter for verifying emails?',
    a: 'Google and Microsoft say clearly whether a mailbox exists. Gateways and some hosts accept everything or refuse to answer. Knowing the provider tells you how far a mailbox check can be trusted.',
  },
  {
    q: 'Is there a limit?',
    a: '30 DNS checks per network an hour, shared with the disposable email checker. Nothing touches the mail server.',
  },
];

export default function MxLookupPage() {
  return (
    <ToolPage
      slug="mx-lookup"
      title={title}
      intro="A domain’s mail servers and who runs them. Public DNS, a second."
      widget={<MxLookup />}
      stepsIntro="DNS only. We never contact the mail server."
      steps={STEPS}
      termsTitle="What the results mean"
      terms={TERMS}
      faq={FAQ}
    />
  );
}
