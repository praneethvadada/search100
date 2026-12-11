import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { CheckCircleIcon } from './icons';

export function Container({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`mx-auto w-full max-w-page px-4 sm:px-6 ${className}`} style={style}>
      {children}
    </div>
  );
}

const TONES = {
  neutral: 'bg-bg-muted text-ink-muted',
  brand: 'bg-brand-soft text-brand',
  accent: 'bg-accent-soft text-accent-ink',
  success: 'bg-success-soft text-success',
} as const;

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-caption font-semibold ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <Badge tone="brand">
      <CheckCircleIcon width={12} height={12} strokeWidth={2.2} />
      Verified
    </Badge>
  );
}

const SIZES = {
  sm: 'h-9 px-3.5 text-label',
  md: 'h-11 px-4 text-body-sm font-semibold',
  lg: 'h-14 px-5 text-body font-bold',
} as const;

const VARIANTS = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover',
  secondary: 'border border-line bg-bg text-ink hover:border-line-strong hover:bg-bg-subtle',
  /** On a coloured band: white, and see-through white. */
  light: 'bg-white text-ink hover:bg-bg-muted',
  glass: 'bg-white/15 text-white hover:bg-white/25',
} as const;

export function buttonClass(variant: keyof typeof VARIANTS = 'secondary', size: keyof typeof SIZES = 'md'): string {
  return `inline-flex items-center justify-center gap-1.5 rounded-md whitespace-nowrap transition-colors ${SIZES[size]} ${VARIANTS[variant]}`;
}

/** External link styled as a button. Opens contact apps or another site. */
export function ActionLink({
  href,
  children,
  label,
  variant = 'secondary',
  size = 'sm',
  newTab = false,
  className = '',
}: {
  href: string;
  children: ReactNode;
  label?: string;
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  newTab?: boolean;
  className?: string;
}) {
  return (
    <a
      href={href}
      aria-label={label}
      className={`${buttonClass(variant, size)} ${className}`}
      {...(newTab ? { target: '_blank', rel: 'noopener nofollow' } : {})}
    >
      {children}
    </a>
  );
}

export function SectionHeading({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="text-heading-1 text-ink">
      {children}
    </h2>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-semibold text-brand underline-offset-2 hover:underline">
      {children}
    </Link>
  );
}
