'use client';

import type { ReactNode } from 'react';
import { useInView, useTicker } from '@/components/site/home/motion';
import { cn } from '@/lib/utils';
import { Channel, ScreenLed, ToolScreen, type Lamp } from './screen';

/*
 * The screen of the newer tools (finder, permutator, catch-all, MX lookup,
 * disposable): what was asked on top, the verdict in big type, then a row of
 * channels and, for some, a printed list. Fed like the others: a sample while
 * the page waits, the running state, the result.
 */

export type VerdictChannel = { name: string; lamp: Lamp; value: string };
export type VerdictLine = { lamp: Lamp; text: string; note?: string };

export type VerdictView = {
  lamp: Lamp;
  mode: string;
  meta?: ReactNode;
  subject: string;
  typing?: boolean;
  /** The verdict in words, null while the check runs. */
  verdict: string | null;
  /** Shown instead of the verdict while it runs. */
  busyWord?: string;
  channels: VerdictChannel[];
  lines?: VerdictLine[];
};

const NBSP = String.fromCharCode(160);

export function VerdictDisplay({ view, compact, hidden }: { view: VerdictView; compact?: boolean; hidden?: boolean }) {
  const lines = view.lines ?? [];
  return (
    <ToolScreen lamp={view.lamp} mode={view.mode} meta={view.meta} compact={compact} hidden={hidden}>
      <p className={cn('lcd mt-6 leading-tight break-all', compact ? 'text-[15px]' : 'text-[17px] sm:mt-8 sm:text-[24px]')}>
        {view.subject || NBSP}
        {view.typing ? (
          <span className="ml-px inline-block h-[0.9em] w-[0.5em] translate-y-[0.1em] bg-screen-foreground/80 motion-safe:animate-blink" />
        ) : null}
      </p>
      <p
        className={cn(
          'lcd mt-3 leading-[0.95] text-balance uppercase [overflow-wrap:anywhere]',
          compact ? 'min-h-[1.9em] text-[24px]' : 'min-h-[1em] text-[30px] sm:mt-4 sm:text-[52px]',
          view.verdict === null && 'text-primary',
        )}
      >
        {view.verdict ?? view.busyWord ?? 'Asking'}
      </p>
      <div
        className={cn(
          'mt-6 grid gap-3 border-t border-screen-dim pt-5',
          view.channels.length >= 3 ? 'grid-cols-3' : 'grid-cols-2',
          !compact && 'sm:mt-10 sm:pt-7',
        )}
      >
        {view.channels.map((c) => (
          <Channel key={c.name} name={c.name} lamp={c.lamp} value={c.value} large={!compact} />
        ))}
      </div>
      {lines.length > 0 && !compact ? (
        <ul className="mt-6 border-t border-screen-dim sm:mt-8">
          {lines.map((l) => (
            <li
              key={l.text}
              className="flex flex-col gap-1 border-b border-screen-dim py-3 last:border-b-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
            >
              <span className="flex min-w-0 items-center gap-2.5 font-mono text-[14px] break-all text-screen-foreground sm:text-[15px]">
                <ScreenLed lamp={l.lamp} className="shrink-0" />
                {l.text}
              </span>
              {l.note ? <span className="cap shrink-0 pl-4 text-screen-foreground/60 sm:pl-0">{l.note}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </ToolScreen>
  );
}

/** The running state: the channels light in turn, round and round, until the answer comes. */
export function verdictRunning(subject: string, ms: number, names: string[], opts: { mode?: string; busyWord?: string } = {}): VerdictView {
  const at = Math.floor(ms / 700) % names.length;
  return {
    lamp: 'busy',
    mode: opts.mode ?? 'Running',
    meta: `${(ms / 1000).toFixed(1)} s`,
    subject,
    verdict: null,
    busyWord: opts.busyWord,
    channels: names.map((name, i) => ({ name, lamp: i === at ? 'busy' : i < at ? 'good' : 'off', value: i === at ? 'Read' : i < at ? 'Done' : 'Wait' })),
  };
}

export type VerdictSample = { subject: string; verdict: string; lamp: Lamp; channels: VerdictChannel[]; lines?: VerdictLine[] };

const TYPE_TICKS = 20;
const STEP_TICKS = 5;
const HOLD_TICKS = 32;

/** Sample checks, typed in and answered, on a loop while in view. */
export function VerdictDemo({ samples, compact, busyWord }: { samples: VerdictSample[]; compact?: boolean; busyWord?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const steps = samples[0]?.channels.length ?? 3;
  const cycle = TYPE_TICKS + STEP_TICKS * steps + HOLD_TICKS;
  const tick = useTicker(95, inView, cycle - 1);
  const n = Math.floor(tick / cycle) % samples.length;
  const s = samples[n]!;
  const at = tick % cycle;
  const k = at - TYPE_TICKS;
  const answered = k >= STEP_TICKS * steps;
  const view: VerdictView = {
    lamp: answered ? s.lamp : at < TYPE_TICKS ? 'off' : 'busy',
    mode: 'Sample',
    meta: `${String(n + 1).padStart(2, '0')} / ${String(samples.length).padStart(2, '0')}`,
    subject: s.subject.slice(0, Math.ceil((Math.min(at, TYPE_TICKS) / TYPE_TICKS) * s.subject.length)),
    typing: at < TYPE_TICKS,
    verdict: answered ? s.verdict : at < TYPE_TICKS ? '' : null,
    busyWord,
    channels: s.channels.map((c, i) =>
      k < i * STEP_TICKS
        ? { name: c.name, lamp: 'off', value: 'Wait' }
        : k < (i + 1) * STEP_TICKS
          ? { name: c.name, lamp: 'busy', value: 'Read' }
          : c,
    ),
    lines: answered ? s.lines : undefined,
  };
  return (
    <div ref={ref}>
      <VerdictDisplay view={view} compact={compact} hidden />
    </div>
  );
}
