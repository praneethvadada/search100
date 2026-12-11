import type { Metadata } from 'next';
import { LoginForm } from '@/components/login-form';
import { Wordmark } from '@/components/logo';
import { Notice } from '@/components/ui';
import { safeNextPath } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; ended?: string }> }) {
  const { next, ended } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Wordmark />
        </div>
        <div className="rounded-lg border border-line bg-bg p-6 shadow-sm">
          <h1 className="text-heading-2 text-ink">Sign in</h1>
          <p className="mt-1 text-body-sm text-ink-muted">Use the account your administrator created for you.</p>
          {ended && (
            <div className="mt-4">
              <Notice tone="warning">Your session ended. Sign in again to continue.</Notice>
            </div>
          )}
          <LoginForm next={safeNextPath(next)} />
        </div>
        <p className="mt-4 text-center text-caption text-ink-subtle">For the Chalk team only. Visitors to the site never need an account.</p>
      </div>
    </main>
  );
}
