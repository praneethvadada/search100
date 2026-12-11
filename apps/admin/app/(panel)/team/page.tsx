import type { AdminTeam } from '@search100/contracts';
import type { Metadata } from 'next';
import { TeamManager } from '@/components/team-manager';
import { Notice, PageHeader } from '@/components/ui';
import { api, can, getMe } from '@/lib/api';

export const metadata: Metadata = { title: 'Team' };

export default async function TeamPage() {
  const me = await getMe();
  if (!can(me, 'users.manage')) {
    return <Notice tone="warning" title="Only administrators can manage the team" />;
  }
  const team = await api<AdminTeam>('/admin/team');
  return (
    <>
      <PageHeader title="Team" description="People who can sign in to this panel. Their role decides what they can change." />
      <TeamManager team={team} meId={me.id} />
    </>
  );
}
