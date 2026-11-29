// Who runs a mail server, read from the MX host name. The one list behind the
// free MX lookup (src/tools/mx-lookup.ts) and the email format pages
// (src/seo/email-formats.ts). A security gateway (Mimecast, Proofpoint) in
// front of the mailboxes is named as such; the mailbox provider behind it is
// not visible in DNS.

export type MailProviderKind = 'mailbox' | 'gateway' | 'forwarding';

export interface MailProvider {
  name: string;
  kind: MailProviderKind;
}

/** MX host suffixes and who they belong to. Longest match wins, so list specific suffixes freely. */
const PROVIDERS: Array<[suffix: string, name: string, kind: MailProviderKind]> = [
  ['aspmx.l.google.com', 'Google Workspace', 'mailbox'],
  ['google.com', 'Google Workspace', 'mailbox'],
  ['googlemail.com', 'Google Workspace', 'mailbox'],
  ['mail.protection.outlook.com', 'Microsoft 365', 'mailbox'],
  ['mx.microsoft', 'Microsoft 365', 'mailbox'],
  ['olc.protection.outlook.com', 'Outlook.com', 'mailbox'],
  ['outlook.com', 'Microsoft 365', 'mailbox'],
  ['zoho.com', 'Zoho Mail', 'mailbox'],
  ['zoho.eu', 'Zoho Mail', 'mailbox'],
  ['zoho.in', 'Zoho Mail', 'mailbox'],
  ['zoho.com.au', 'Zoho Mail', 'mailbox'],
  ['zohomail.com', 'Zoho Mail', 'mailbox'],
  ['protonmail.ch', 'Proton Mail', 'mailbox'],
  ['proton.ch', 'Proton Mail', 'mailbox'],
  ['messagingengine.com', 'Fastmail', 'mailbox'],
  ['icloud.com', 'iCloud Mail', 'mailbox'],
  ['yahoodns.net', 'Yahoo Mail', 'mailbox'],
  ['yandex.net', 'Yandex 360', 'mailbox'],
  ['yandex.ru', 'Yandex 360', 'mailbox'],
  ['mail.ru', 'Mail.ru', 'mailbox'],
  ['qq.com', 'Tencent Exmail', 'mailbox'],
  ['tutanota.de', 'Tuta', 'mailbox'],
  ['mailbox.org', 'mailbox.org', 'mailbox'],
  ['migadu.com', 'Migadu', 'mailbox'],
  ['titan.email', 'Titan', 'mailbox'],
  ['secureserver.net', 'GoDaddy', 'mailbox'],
  ['privateemail.com', 'Namecheap Private Email', 'mailbox'],
  ['emailsrvr.com', 'Rackspace Email', 'mailbox'],
  ['ionos.com', 'IONOS', 'mailbox'],
  ['ionos.de', 'IONOS', 'mailbox'],
  ['ionos.co.uk', 'IONOS', 'mailbox'],
  ['kundenserver.de', 'IONOS', 'mailbox'],
  ['1and1.com', 'IONOS', 'mailbox'],
  ['rzone.de', 'Strato', 'mailbox'],
  ['ovh.net', 'OVHcloud', 'mailbox'],
  ['gandi.net', 'Gandi', 'mailbox'],
  ['one.com', 'one.com', 'mailbox'],
  ['simply.com', 'Simply.com', 'mailbox'],
  ['hostinger.com', 'Hostinger', 'mailbox'],
  ['hostinger.in', 'Hostinger', 'mailbox'],
  ['mailspamprotection.com', 'SiteGround', 'gateway'],
  ['awsapps.com', 'Amazon WorkMail', 'mailbox'],
  ['amazonaws.com', 'Amazon SES or WorkMail', 'mailbox'],
  ['mimecast.com', 'Mimecast', 'gateway'],
  ['mimecast.co.za', 'Mimecast', 'gateway'],
  ['pphosted.com', 'Proofpoint', 'gateway'],
  ['ppe-hosted.com', 'Proofpoint Essentials', 'gateway'],
  ['arsmtp.com', 'Proofpoint Essentials', 'gateway'],
  ['barracudanetworks.com', 'Barracuda', 'gateway'],
  ['iphmx.com', 'Cisco Secure Email', 'gateway'],
  ['messagelabs.com', 'Symantec Email Security', 'gateway'],
  ['trendmicro.com', 'Trend Micro', 'gateway'],
  ['trendmicro.eu', 'Trend Micro', 'gateway'],
  ['sophos.com', 'Sophos Email', 'gateway'],
  ['hornetsecurity.com', 'Hornetsecurity', 'gateway'],
  ['forcepoint.com', 'Forcepoint', 'gateway'],
  ['mailcontrol.com', 'Forcepoint', 'gateway'],
  ['fireeyecloud.com', 'Trellix', 'gateway'],
  ['spamexperts.com', 'SpamExperts', 'gateway'],
  ['antispamcloud.com', 'SpamExperts', 'gateway'],
  ['mx.cloudflare.net', 'Cloudflare Email Routing', 'forwarding'],
  ['improvmx.com', 'ImprovMX', 'forwarding'],
  ['forwardemail.net', 'Forward Email', 'forwarding'],
  ['mailgun.org', 'Mailgun', 'forwarding'],
  ['sendgrid.net', 'SendGrid', 'forwarding'],
];

/** The known provider behind one MX host, or null. */
export function mailProvider(mxHost: string): MailProvider | null {
  const h = mxHost.toLowerCase().replace(/\.$/, '');
  let best: [string, string, MailProviderKind] | null = null;
  for (const entry of PROVIDERS) {
    const [suffix] = entry;
    if ((h === suffix || h.endsWith(`.${suffix}`)) && (!best || suffix.length > best[0].length)) best = entry;
  }
  return best ? { name: best[1], kind: best[2] } : null;
}
