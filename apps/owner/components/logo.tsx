/** The Chalk mark: a book under a rising sun. Same artwork as the public site's icon. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="10" fill="#ff9b7a" />
      <circle cx="16" cy="10.2" r="3.3" fill="#3730a3" />
      <path d="M15.3 16.1c-2.5-1.5-5.3-1.9-8.3-1.4v9.2c3-.5 5.8-.1 8.3 1.4z" fill="#1a1033" />
      <path d="M16.7 16.1c2.5-1.5 5.3-1.9 8.3-1.4v9.2c-3-.5-5.8-.1-8.3 1.4z" fill="#1a1033" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="text-title font-bold text-ink">Chalk</span>
      <span className="rounded bg-accent-soft px-1.5 py-0.5 text-caption font-semibold text-accent-ink">
        For institutions
      </span>
    </span>
  );
}
