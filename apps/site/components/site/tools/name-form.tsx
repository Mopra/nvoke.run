'use client';

import { useId, type FormEvent, type ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { fieldClass } from './tool-form';

export type NameFields = { first: string; middle?: string; last: string; domain: string };

/**
 * The finder's and the permutator's form: first and last name (a middle name
 * for the permutator) and the company domain, each on its hairline, the dark
 * key under them. Same hint, error and children as ToolForm.
 */
export function NameForm({
  value,
  onChange,
  onSubmit,
  busy = false,
  submitLabel,
  busyLabel,
  hint,
  error,
  withMiddle = false,
  children,
}: {
  value: NameFields;
  onChange: (value: NameFields) => void;
  onSubmit: () => void;
  busy?: boolean;
  submitLabel: string;
  busyLabel?: string;
  hint?: ReactNode;
  error?: string | null;
  withMiddle?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!busy) onSubmit();
  }

  const field = (key: keyof NameFields, label: string, placeholder: string, autoComplete: string, className?: string) => (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <label htmlFor={`${id}-${key}`} className="cap text-muted-foreground">
        {label}
      </label>
      <input
        id={`${id}-${key}`}
        name={key}
        type="text"
        inputMode={key === 'domain' ? 'url' : 'text'}
        autoComplete={autoComplete}
        autoCapitalize={key === 'domain' ? 'none' : 'words'}
        autoCorrect="off"
        spellCheck={false}
        required={key !== 'middle'}
        placeholder={placeholder}
        value={value[key] ?? ''}
        onChange={(e) => onChange({ ...value, [key]: e.target.value })}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={fieldClass}
      />
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className={cn('grid gap-6 sm:gap-5', withMiddle ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
        {field('first', 'First name', 'Jane', 'off')}
        {withMiddle ? field('middle', 'Middle name, optional', 'Ann', 'off') : null}
        {field('last', 'Last name', 'Doe', 'off')}
      </div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-5">
        {field('domain', 'Company domain', 'company.com', 'off', 'flex-1')}
        <Button type="submit" size="xl" variant="dark" disabled={busy} aria-busy={busy} className="w-full sm:w-auto">
          {busy ? <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
          {busy ? (busyLabel ?? submitLabel) : submitLabel}
        </Button>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="flex items-center gap-2 text-sm text-pretty text-foreground">
          <span aria-hidden="true" className="led bg-destructive" />
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-sm text-pretty text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {children}
    </form>
  );
}
