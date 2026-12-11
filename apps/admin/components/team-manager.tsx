'use client';

import type { AdminTeam, AdminUser, CreatedAdminUser } from '@search100/contracts';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition, type FormEvent } from 'react';
import { addTeamMember, resetTeamPassword, updateTeamMember } from '@/lib/actions';
import { formatDateTime, timeAgo } from '@/lib/format';
import { PlusIcon } from './icons';
import { Badge, buttonClass, Card, Field, Notice, selectClass, textInputClass } from './ui';

export function TeamManager({ team, meId }: { team: AdminTeam; meId: number }) {
  const router = useRouter();
  const [users, setUsers] = useState(team.users);
  const [created, setCreated] = useState<(CreatedAdminUser & { reset: boolean }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  useEffect(() => setUsers(team.users), [team.users]);

  const roleName = (key: string) => team.roles.find((r) => r.key === key)?.name ?? key;

  async function change(user: AdminUser, input: { role?: string; isActive?: boolean }) {
    setError(null);
    setBusyId(user.id);
    const result = await updateTeamMember(user.id, input);
    setBusyId(null);
    if (result?.ok) setUsers((list) => list.map((u) => (u.id === user.id ? result.data : u)));
    else setError(result?.message ?? 'Could not save that change.');
  }

  async function reset(user: AdminUser) {
    if (!window.confirm(`Give ${user.name} a new temporary password? Their current password stops working and they are signed out everywhere.`)) return;
    setError(null);
    setBusyId(user.id);
    const result = await resetTeamPassword(user.id);
    setBusyId(null);
    if (result?.ok) setCreated({ ...result.data, reset: true });
    else setError(result?.message ?? 'Could not reset the password.');
  }

  return (
    <div className="space-y-6">
      {created && <TemporaryPassword created={created} onClose={() => setCreated(null)} />}
      {error && <Notice tone="danger">{error}</Notice>}

      <div className="overflow-x-auto rounded-lg border border-line bg-bg">
        <table className="w-full min-w-[720px] text-left text-body-sm">
          <thead className="border-b border-line bg-bg-subtle text-label text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-semibold">Person</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">Role</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">Last signed in</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">Status</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((user) => {
              const self = user.id === meId;
              const busy = busyId === user.id;
              return (
                <tr key={user.id} className={user.isActive ? '' : 'bg-bg-subtle text-ink-muted'}>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-ink">
                      {user.name}
                      {self && <span className="ml-2 text-caption font-normal text-ink-subtle">You</span>}
                    </p>
                    <p className="text-caption text-ink-subtle">{user.email}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    {self ? (
                      roleName(user.roles[0] ?? '')
                    ) : (
                      <select
                        aria-label={`Role for ${user.name}`}
                        value={user.roles[0] ?? ''}
                        disabled={busy}
                        onChange={(e) => void change(user, { role: e.target.value })}
                        className={`${selectClass} h-9 w-auto`}
                      >
                        {team.roles.map((role) => (
                          <option key={role.key} value={role.key}>
                            {role.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {user.lastLoginAt ? <span title={formatDateTime(user.lastLoginAt)}>{timeAgo(user.lastLoginAt)}</span> : 'Never'}
                  </td>
                  <td className="px-4 py-2.5">{user.isActive ? <Badge tone="success">Active</Badge> : <Badge>Switched off</Badge>}</td>
                  <td className="px-4 py-2.5">
                    {!self && (
                      <div className="flex justify-end gap-2">
                        <button type="button" disabled={busy} onClick={() => void reset(user)} className={buttonClass('ghost', 'sm')}>
                          Reset password
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (!user.isActive || window.confirm(`Switch off ${user.name}'s account? They are signed out straight away.`))
                              void change(user, { isActive: !user.isActive });
                          }}
                          className={buttonClass(user.isActive ? 'danger' : 'secondary', 'sm')}
                        >
                          {user.isActive ? 'Switch off' : 'Switch on'}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AddPerson
          roles={team.roles}
          onCreated={(result) => {
            setCreated({ ...result, reset: false });
            setUsers((list) => [...list, result.user]);
            router.refresh();
          }}
        />
        <Card title="What each role can do" id="roles">
          <dl className="space-y-3 text-body-sm">
            {team.roles.map((role) => (
              <div key={role.key}>
                <dt className="font-semibold text-ink">{role.name}</dt>
                <dd className="text-ink-muted">{role.description ?? '—'}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}

function AddPerson({ roles, onCreated }: { roles: AdminTeam['roles']; onCreated: (created: CreatedAdminUser) => void }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const defaultRole = roles.find((r) => r.key === 'editor')?.key ?? roles.at(-1)?.key ?? '';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const input = { name: String(data.get('name') ?? '').trim(), email: String(data.get('email') ?? '').trim(), role: String(data.get('role') ?? '') };
    setError(null);
    setIssues({});
    startTransition(async () => {
      const result = await addTeamMember(input);
      if (!result) return;
      if (result.ok) {
        form.reset();
        onCreated(result.data);
      } else {
        setError(result.message);
        setIssues(Object.fromEntries(result.issues.map((i) => [i.path, i.message])));
      }
    });
  }

  return (
    <Card title="Add a person" id="add-person" description="They get a temporary password, shown to you once.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Name" htmlFor="new-name" error={issues.name ? 'Use at least 2 characters.' : null}>
          <input id="new-name" name="name" required minLength={2} maxLength={120} autoComplete="off" className={textInputClass} />
        </Field>
        <Field label="Email address" htmlFor="new-email" error={issues.email ? 'Enter a valid email address.' : null}>
          <input id="new-email" name="email" type="email" required maxLength={160} autoComplete="off" className={textInputClass} />
        </Field>
        <Field label="Role" htmlFor="new-role">
          <select id="new-role" name="role" defaultValue={defaultRole} className={selectClass}>
            {roles.map((role) => (
              <option key={role.key} value={role.key}>
                {role.name}
              </option>
            ))}
          </select>
        </Field>
        {error && !Object.keys(issues).length && (
          <p role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className={buttonClass('primary')}>
          <PlusIcon width={16} height={16} />
          {pending ? 'Adding…' : 'Add person'}
        </button>
      </form>
    </Card>
  );
}

export function TemporaryPassword({ created, onClose }: { created: CreatedAdminUser & { reset: boolean }; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div role="status" className="rounded-lg border border-brand bg-brand-soft p-4">
      <p className="font-semibold text-ink">
        {created.reset ? `New temporary password for ${created.user.name}` : `${created.user.name} can now sign in`}
      </p>
      <p className="mt-1 text-body-sm text-ink-muted">
        Give them this password privately, for example in person or by phone. It is shown only now. They can change it under Account after signing in.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="rounded-md border border-line bg-bg px-3 py-2 font-mono text-body text-ink select-all">{created.temporaryPassword}</code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(created.temporaryPassword).then(() => setCopied(true));
          }}
          className={buttonClass('secondary', 'sm')}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" onClick={onClose} className={buttonClass('ghost', 'sm')}>
          Done
        </button>
      </div>
    </div>
  );
}
