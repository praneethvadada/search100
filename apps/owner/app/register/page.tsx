import type { Metadata } from 'next';
import Link from 'next/link';
import { Wordmark } from '@/components/logo';
import { RegisterForm } from '@/components/register-form';

export const metadata: Metadata = { title: 'Create an account' };

export default function RegisterPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Wordmark />
        </div>
        <div className="rounded-lg border border-line bg-bg p-6 shadow-sm">
          <h1 className="text-heading-2 text-ink">List your institution, free</h1>
          <ol className="mt-3 space-y-1.5 text-body-sm text-ink-muted">
            <li>
              <span className="font-semibold text-ink">1.</span> Create an account.
            </li>
            <li>
              <span className="font-semibold text-ink">2.</span> Find your institution on the site,
              or add it if it is not there.
            </li>
            <li>
              <span className="font-semibold text-ink">3.</span> Our team calls the number on the
              listing to check that it is you.
            </li>
          </ol>
          <RegisterForm />
        </div>
        <p className="mt-4 text-center text-body-sm text-ink-muted">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
