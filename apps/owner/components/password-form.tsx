'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { changePassword } from '@/lib/actions';
import { buttonClass, Field, textInputClass } from './ui';

const MIN_LENGTH = 12;

export function PasswordForm() {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const current = String(data.get('currentPassword') ?? '');
    const next = String(data.get('newPassword') ?? '');
    const confirm = String(data.get('confirmPassword') ?? '');
    setDone(false);

    const found: Record<string, string> = {};
    if (!current) found.currentPassword = 'Enter your current password.';
    if (next.length < MIN_LENGTH)
      found.newPassword = `Use at least ${MIN_LENGTH} characters. A few unrelated words work well.`;
    else if (next !== confirm) found.confirmPassword = 'This does not match the new password.';
    setErrors(found);
    if (Object.keys(found).length) return;

    startTransition(async () => {
      const result = await changePassword(current, next);
      if (!result) return;
      if (result.ok) {
        form.reset();
        setDone(true);
        return;
      }
      const byField: Record<string, string> = {};
      for (const issue of result.issues) {
        if (issue.path === 'currentPassword') byField.currentPassword = result.message;
        if (issue.path === 'newPassword')
          byField.newPassword = issue.message.startsWith('Use') ? issue.message : result.message;
      }
      setErrors(Object.keys(byField).length ? byField : { _form: result.message });
    });
  }

  const invalid = (key: string) =>
    errors[key] ? { 'aria-invalid': true as const, 'aria-describedby': `${key}-error` } : {};

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {/* Lets password managers save the new password against the right account. */}
      <input type="text" name="username" autoComplete="username" hidden readOnly />
      <Field label="Current password" htmlFor="currentPassword" error={errors.currentPassword}>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          className={textInputClass}
          {...invalid('currentPassword')}
        />
      </Field>
      <Field
        label="New password"
        htmlFor="newPassword"
        error={errors.newPassword}
        hint={`At least ${MIN_LENGTH} characters.`}
      >
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={MIN_LENGTH}
          className={textInputClass}
          {...invalid('newPassword')}
        />
      </Field>
      <Field label="New password again" htmlFor="confirmPassword" error={errors.confirmPassword}>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          className={textInputClass}
          {...invalid('confirmPassword')}
        />
      </Field>
      {errors._form && (
        <p role="alert" className="text-body-sm text-danger">
          {errors._form}
        </p>
      )}
      {done && (
        <p role="status" className="text-body-sm text-success">
          Password changed. Other devices have been signed out.
        </p>
      )}
      <button type="submit" disabled={pending} className={buttonClass('primary')}>
        {pending ? 'Changing…' : 'Change password'}
      </button>
    </form>
  );
}
