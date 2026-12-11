'use client';

import type { OwnerAccount } from '@search100/contracts';
import { useRouter } from 'next/navigation';
import { useState, useTransition, type FormEvent } from 'react';
import { updateAccount } from '@/lib/actions';
import { buttonClass, Field, textInputClass } from './ui';

export function AccountForm({ account }: { account: OwnerAccount }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = {
      name: String(data.get('name') ?? '').trim(),
      phone: String(data.get('phone') ?? '').trim(),
      businessName: String(data.get('businessName') ?? '').trim(),
    };
    setIssues({});
    setMessage(null);
    startTransition(async () => {
      const result = await updateAccount(input);
      if (!result) return;
      if (result.ok) {
        setMessage({ ok: true, text: 'Saved.' });
        router.refresh();
      } else {
        setIssues(
          Object.fromEntries(
            result.issues.map((i) => [
              i.path,
              i.path === 'phone'
                ? 'Use digits, like +91 98765 43210.'
                : 'Use at least 2 characters.',
            ]),
          ),
        );
        setMessage({
          ok: false,
          text: result.issues.length ? 'Some fields need attention.' : result.message,
        });
      }
    });
  }

  const invalid = (key: string) =>
    issues[key] ? { 'aria-invalid': true as const, 'aria-describedby': `a-${key}-error` } : {};

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label="Email address" htmlFor="a-email" hint="To change it, contact our team.">
        <input
          id="a-email"
          value={account.email}
          readOnly
          className={`${textInputClass} bg-bg-subtle text-ink-muted`}
        />
      </Field>
      <Field label="Your name" htmlFor="a-name" error={issues.name ?? null}>
        <input
          id="a-name"
          name="name"
          defaultValue={account.name}
          autoComplete="name"
          maxLength={120}
          className={textInputClass}
          {...invalid('name')}
        />
      </Field>
      <Field
        label="Institution or organisation"
        htmlFor="a-businessName"
        error={issues.businessName ?? null}
      >
        <input
          id="a-businessName"
          name="businessName"
          defaultValue={account.businessName}
          autoComplete="organization"
          maxLength={200}
          className={textInputClass}
          {...invalid('businessName')}
        />
      </Field>
      <Field label="Phone" htmlFor="a-phone" error={issues.phone ?? null}>
        <input
          id="a-phone"
          name="phone"
          type="tel"
          defaultValue={account.phone ?? ''}
          autoComplete="tel"
          className={textInputClass}
          {...invalid('phone')}
        />
      </Field>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass('primary')}>
          {pending ? 'Saving…' : 'Save'}
        </button>
        {message && (
          <p
            role="status"
            className={`text-body-sm ${message.ok ? 'text-success' : 'text-danger'}`}
          >
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
