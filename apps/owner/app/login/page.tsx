import type { Metadata } from 'next';
import Link from 'next/link';
import { LoginForm } from '@/components/login-form';
import { Wordmark } from '@/components/logo';
import { Notice } from '@/components/ui';
import { config } from '@/lib/config';
import { safeNextPath } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; ended?: string }>;
}) {
  const { next, ended } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Wordmark />
        </div>
        <div className="rounded-lg border border-line bg-bg p-6 shadow-sm">
          <h1 className="text-heading-2 text-ink">Sign in</h1>
          <p className="mt-1 text-body-sm text-ink-muted">
            Keep your institution’s listing up to date: photos, fees, admissions and contacts.
          </p>
          {ended && (
            <div className="mt-4">
              <Notice tone="warning">Your session ended. Sign in again to continue.</Notice>
            </div>
          )}
          <LoginForm next={safeNextPath(next)} />
          <details className="mt-4 text-body-sm text-ink-muted">
            <summary className="cursor-pointer text-label text-brand">
              Forgot your password?
            </summary>
            <p className="mt-2">
              {config.supportEmail ? (
                <>
                  Write to{' '}
                  <a href={`mailto:${config.supportEmail}`} className="text-brand underline">
                    {config.supportEmail}
                  </a>{' '}
                  from the email address you signed up with.
                </>
              ) : (
                'Contact our team from the email address you signed up with.'
              )}{' '}
              We call the phone number on your account and give you a temporary password.
            </p>
          </details>
        </div>
        <p className="mt-4 text-center text-body-sm text-ink-muted">
          Run a school, college or coaching centre?{' '}
          <Link href="/register" className="font-semibold text-brand hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
