import type { AdminOwner } from '@search100/contracts';
import type { Metadata } from 'next';
import { OwnerManager } from '@/components/owner-manager';
import { Notice, PageHeader } from '@/components/ui';
import { api, can, getMe } from '@/lib/api';

export const metadata: Metadata = { title: 'Owners' };

export default async function OwnersPage() {
  const me = await getMe();
  if (!can(me, 'owners.manage')) {
    return <Notice tone="warning" title="Your role cannot manage owner accounts" />;
  }
  const owners = await api<AdminOwner[]>('/admin/owners');
  return (
    <>
      <PageHeader
        title="Owners"
        description="Institution owners who signed up on the owner site. They can edit the listings they manage. If one forgets their password, reset it here and tell them by phone."
      />
      <OwnerManager owners={owners} />
    </>
  );
}
