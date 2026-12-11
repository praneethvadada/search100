import type { PublicationStatus, VerificationStatus } from '@search100/contracts';
import type { ReactNode } from 'react';
import { PUBLICATION_LABEL, VERIFICATION_LABEL } from '@/lib/format';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover disabled:bg-line-strong',
  secondary:
    'border border-line bg-bg text-ink hover:border-line-strong hover:bg-bg-subtle disabled:text-ink-subtle',
  danger:
    'border border-line bg-bg text-danger hover:border-danger hover:bg-danger-soft disabled:text-ink-subtle',
  ghost: 'text-ink-muted hover:bg-bg-muted hover:text-ink disabled:text-ink-subtle',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 rounded-md px-3 text-label',
  md: 'h-10 gap-2 rounded-md px-4 text-body-sm font-semibold',
};

/** Shared by <button> and <a> so links and buttons look the same. */
export function buttonClass(
  variant: ButtonVariant = 'secondary',
  size: ButtonSize = 'md',
  extra = '',
): string {
  return [
    'inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-colors',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed',
    VARIANTS[variant],
    SIZES[size],
    extra,
  ].join(' ');
}

export const inputClass = [
  'block w-full rounded-md border border-line bg-bg px-3 text-body-sm text-ink placeholder:text-ink-subtle',
  'focus:border-brand focus:outline-2 focus:outline-offset-0 focus:outline-brand-soft',
  'aria-invalid:border-danger disabled:bg-bg-subtle disabled:text-ink-muted',
].join(' ');

export const textInputClass = `${inputClass} h-10`;
export const selectClass = `${inputClass} h-10 pr-8`;
export const textareaClass = `${inputClass} py-2 leading-6`;

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';

const TONES: Record<Tone, string> = {
  neutral: 'bg-bg-muted text-ink-muted',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  brand: 'bg-brand-soft text-brand',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-caption whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const PUBLICATION_TONE: Record<PublicationStatus, Tone> = {
  DRAFT: 'neutral',
  PUBLISHED: 'success',
  UNPUBLISHED: 'warning',
  SUSPENDED: 'danger',
  ARCHIVED: 'neutral',
};

export function PublicationBadge({ status }: { status: PublicationStatus }) {
  return <Badge tone={PUBLICATION_TONE[status]}>{PUBLICATION_LABEL[status]}</Badge>;
}

const VERIFICATION_TONE: Record<VerificationStatus, Tone> = {
  UNVERIFIED: 'neutral',
  PENDING: 'info',
  VERIFIED: 'brand',
  REJECTED: 'danger',
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  return <Badge tone={VERIFICATION_TONE[status]}>{VERIFICATION_LABEL[status]}</Badge>;
}

export function PageHeader({
  title,
  description,
  actions,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {children}
        <h1 className="text-heading-1 text-ink">{title}</h1>
        {description && <p className="mt-1 text-body-sm text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Card({
  title,
  description,
  actions,
  children,
  id,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section aria-labelledby={id} className="rounded-lg border border-line bg-bg">
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            {title && (
              <h2 id={id} className="text-heading-3 text-ink">
                {title}
              </h2>
            )}
            {description && <p className="mt-0.5 text-body-sm text-ink-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

/** A labelled form control with an optional hint and error message. */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional,
  className = '',
  children,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-label text-ink">
        {label}
        {optional && <span className="ml-1 font-normal text-ink-subtle">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} className="mt-1 text-caption text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-caption text-ink-subtle">{hint}</p>
      )}
    </div>
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-md px-4 py-3 text-body-sm ${TONES[tone]}`}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? 'mt-1' : ''}>{children}</div>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line px-6 py-10 text-center">
      <p className="text-title text-ink">{title}</p>
      {children && <div className="mt-2 text-body-sm text-ink-muted">{children}</div>}
    </div>
  );
}
