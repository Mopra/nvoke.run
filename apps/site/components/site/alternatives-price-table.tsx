import { formatCount, formatPrice } from '@/lib/pricing';
import { TABLE_VOLUMES, type PriceRow } from '@/lib/alternatives';
import { cn } from '@/lib/utils';

function cell(price: number | null, perThousand: number | null): { main: string; sub: string } {
  if (price === null) return { main: 'n/a', sub: 'not published' };
  if (price === 0) return { main: 'Free', sub: '' };
  return { main: formatPrice(price), sub: `${formatPrice(perThousand ?? 0)} per 1,000` };
}

/** What 1,000 and 10,000 verified emails a month cost on each tool, in USD, monthly billing. */
export function AlternativesPriceTable({ rows }: { rows: PriceRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[28rem] border-b text-left text-[15px]">
        <caption className="sr-only">Monthly price for verified emails, in US dollars</caption>
        <thead>
          <tr className="cap text-muted-foreground">
            <th scope="col" className="py-3 pr-4 font-normal">
              Tool
            </th>
            {TABLE_VOLUMES.map((v) => (
              <th key={v} scope="col" className="py-3 pr-4 text-right font-normal last:pr-0">
                {formatCount(v)} a month
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.slug} className="border-t">
              <th scope="row" className={cn('py-4 pr-4 font-normal', r.slug === 'nvoke' && 'text-primary')}>
                {r.name}
              </th>
              {r.prices.map((p, i) => {
                const { main, sub } = cell(p, r.perThousand[i] ?? null);
                return (
                  <td key={TABLE_VOLUMES[i]} className="py-4 pr-4 text-right last:pr-0">
                    <span className="block font-mono tabular-nums">{main}</span>
                    {sub ? <span className="cap block text-muted-foreground">{sub}</span> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
