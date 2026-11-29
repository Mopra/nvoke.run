import { formatCount } from '@/lib/pricing';
import { money, type Competitor } from '@/lib/vs';

function credits(n: number): string {
  return Number.isFinite(n) ? formatCount(n) : 'Unlimited';
}

/** A competitor's published plans as hairline rows, with the date and source under them. */
export function VsPlans({ c }: { c: Competitor }) {
  const hasAnnual = c.plans.some((p) => p.annual !== null && p.annual > 0);
  const readOn = new Date(c.readOn).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className="flex flex-col">
      {c.plans.length === 0 ? (
        <p className="max-w-2xl border-t border-b py-6 text-[15px] text-pretty text-muted-foreground">{c.creditNote}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] border-b text-left text-[15px]">
            <caption className="sr-only">{c.name} plans</caption>
            <thead>
              <tr className="cap text-muted-foreground">
                <th scope="col" className="py-3 pr-4 font-normal">
                  Plan
                </th>
                <th scope="col" className="py-3 pr-4 text-right font-normal">
                  Credits a month
                </th>
                <th scope="col" className="py-3 pr-4 text-right font-normal">
                  Monthly
                </th>
                {hasAnnual ? (
                  <th scope="col" className="py-3 text-right font-normal">
                    Yearly, a month
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {c.plans.map((p) => (
                <tr key={p.name} className="border-t">
                  <th scope="row" className="py-3 pr-4 font-normal">
                    {p.name}
                    {p.perSeat ? <span className="cap ml-2 text-muted-foreground">per seat</span> : null}
                  </th>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">
                    {credits(p.credits)}
                    {p.annualCredits && p.annualCredits !== p.credits ? (
                      <span className="text-muted-foreground"> ({credits(p.annualCredits)} yearly)</span>
                    ) : null}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">{p.monthly === null ? 'n/a' : money(c, p.monthly)}</td>
                  {hasAnnual ? (
                    <td className="py-3 text-right font-mono tabular-nums">{p.annual === null ? 'n/a' : money(c, p.annual)}</td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-6 max-w-3xl text-xs leading-relaxed text-pretty text-muted-foreground">
        Free: {c.freeTier}. Read from{' '}
        <a href={c.source} rel="noopener" className="underline underline-offset-4">
          {c.source.replace('https://', '')}
        </a>{' '}
        on {readOn}, excluding taxes. Plans change, so check theirs before you decide.
      </p>
    </div>
  );
}
