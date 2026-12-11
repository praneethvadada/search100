import type { Metadata } from 'next';
import { PasswordForm } from '@/components/password-form';
import { Card, PageHeader } from '@/components/ui';
import { getMe } from '@/lib/api';

export const metadata: Metadata = { title: 'Your account' };

export default async function AccountPage() {
  const me = await getMe();
  return (
    <>
      <PageHeader title="Your account" />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card title="Details" id="details" description="An administrator can change your name or role under Team.">
          <dl className="space-y-3 text-body-sm">
            <div>
              <dt className="text-label text-ink-muted">Name</dt>
              <dd className="text-ink">{me.name}</dd>
            </div>
            <div>
              <dt className="text-label text-ink-muted">Email address</dt>
              <dd className="text-ink">{me.email}</dd>
            </div>
          </dl>
        </Card>
        <Card title="Change password" id="password" description="You stay signed in here. Every other device is signed out.">
          <PasswordForm />
        </Card>
      </div>
    </>
  );
}
