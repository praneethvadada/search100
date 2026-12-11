import Link from 'next/link';
import { Wordmark } from '@/components/logo';
import { buttonClass } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <Wordmark />
      <h1 className="text-heading-2 text-ink">Not found</h1>
      <p className="text-body-sm text-ink-muted">
        This page or listing does not exist, or it was removed.
      </p>
      <Link href="/" className={buttonClass('secondary')}>
        Back to the overview
      </Link>
    </main>
  );
}
