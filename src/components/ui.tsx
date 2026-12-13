import React from 'react';

/* Small shared building blocks. Kept deliberately plain. */

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ');
}

interface SegmentedOption<T extends string | number> {
  value: T;
  label: React.ReactNode;
  title?: string;
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md'
}: {
  options: SegmentedOption<T>[];
  value: T | null;
  onChange: (v: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex items-center rounded-md border border-line bg-surface p-0.5"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cx(
              'rounded-[5px] font-medium whitespace-nowrap transition-colors',
              size === 'sm' ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-[13px]',
              active ? 'bg-ink text-bg' : 'text-muted hover:text-ink'
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Section({
  title,
  aside,
  children,
  className
}: {
  title?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('rounded-lg border border-line bg-surface', className)}>
      {(title || aside) && (
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3 sm:px-5">
          {title && <h2 className="text-sm font-semibold tracking-tight">{title}</h2>}
          {aside && <div className="flex flex-wrap items-center gap-2">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Notice({
  tone = 'neutral',
  children,
  action
}: {
  tone?: 'neutral' | 'bad' | 'warn';
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div
      role={tone === 'bad' ? 'alert' : 'status'}
      className={cx(
        'flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm',
        tone === 'bad' && 'border-bad/30 bg-bad/5 text-ink',
        tone === 'warn' && 'border-warn/30 bg-warn/5 text-ink',
        tone === 'neutral' && 'border-line bg-surface text-ink-2'
      )}
    >
      <div className="min-w-0">{children}</div>
      {action}
    </div>
  );
}

export function TextButton({
  children,
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-50',
        className
      )}
    >
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx('inline-block size-4 animate-spin rounded-full border-2 border-line-strong border-t-ink', className)}
    />
  );
}
