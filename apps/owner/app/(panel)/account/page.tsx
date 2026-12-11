import type { Metadata } from 'next';
import { AccountForm } from '@/components/account-form';
import { PasswordForm } from '@/components/password-form';
import { Card, PageHeader } from '@/components/ui';
import { getOverview } from '@/lib/api';

export const metadata: Metadata = { title: 'Your account' };

export default async function AccountPage() {
  const { account } = await getOverview();
  return (
    <>
      <PageHeader title="Your account" />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card
          title="Your details"
          id="details"
          description="For our team only: we use them to reach you about your listings. They are not shown on the site."
        >
          <AccountForm account={account} />
        </Card>
        <Card
          title="Change password"
          id="password"
          description="You stay signed in here. Every other device is signed out."
        >
          <PasswordForm />
        </Card>
      </div>
    </>
  );
}
