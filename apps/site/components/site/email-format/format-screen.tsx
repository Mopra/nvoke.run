import type { EmailFormatResponse } from '@nvoke/shared';
import { Channel, ToolScreen } from '@/components/site/tools/screen';
import { patternTemplate, percent } from '@/lib/email-format';

/**
 * The format on the dot matrix display: the template, the placeholder
 * person's address, and four channels read off the data.
 */
export function FormatScreen({ data }: { data: EmailFormatResponse }) {
  const { domain, pattern, total, share, provider, catchAll } = data;
  return (
    <ToolScreen lamp="good" mode="Format" meta={`${pattern.count} of ${total} addresses`}>
      <p className="cap mt-6 break-all text-screen-foreground/60 sm:mt-8">{patternTemplate(pattern.pattern, domain)}</p>
      <p className="lcd mt-3 text-[22px] leading-tight break-all sm:text-[34px]">{pattern.example}</p>
      <div className="mt-8 grid grid-cols-2 gap-6 sm:mt-10 sm:grid-cols-4">
        <Channel name="Share" lamp="good" value={percent(share)} large />
        <Channel name="Addresses" lamp="good" value={String(total)} large />
        <Channel name="Mail" lamp={provider ? 'info' : 'off'} value={provider?.name ?? 'Unknown'} />
        <Channel
          name="Catch-all"
          lamp={catchAll === null ? 'off' : catchAll ? 'warn' : 'good'}
          value={catchAll === null ? 'Unknown' : catchAll ? 'Yes' : 'No'}
        />
      </div>
    </ToolScreen>
  );
}
