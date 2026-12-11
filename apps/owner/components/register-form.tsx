'use client';

import { useActionState } from 'react';
import { register, type RegisterState } from '@/lib/actions';
import { buttonClass, Field, textInputClass } from './ui';

const initial: RegisterState = {
  error: null,
  issues: {},
  values: { name: '', email: '', phone: '', businessName: '' },
};

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, initial);
  const issue = (key: string) => state.issues[key] ?? null;
  const invalid = (key: string) =>
    state.issues[key] ? { 'aria-invalid': true as const, 'aria-describedby': `${key}-error` } : {};

  return (
    <form action={action} className="mt-5 space-y-4" noValidate>
      <Field label="Your name" htmlFor="name" error={issue('name')}>
        <input
          id="name"
          name="name"
          autoComplete="name"
          required
          maxLength={120}
          defaultValue={state.values.name}
          className={textInputClass}
          {...invalid('name')}
        />
      </Field>
      <Field
        label="Institution or organisation"
        htmlFor="businessName"
        error={issue('businessName')}
        hint="If you run several, use the group’s name."
      >
        <input
          id="businessName"
          name="businessName"
          autoComplete="organization"
          required
          maxLength={200}
          defaultValue={state.values.businessName}
          className={textInputClass}
          {...invalid('businessName')}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email address" htmlFor="email" error={issue('email')}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={160}
            defaultValue={state.values.email}
            className={textInputClass}
            {...invalid('email')}
          />
        </Field>
        <Field label="Phone" htmlFor="phone" error={issue('phone')}>
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            placeholder="+91 98765 43210"
            defaultValue={state.values.phone}
            className={textInputClass}
            {...invalid('phone')}
          />
        </Field>
      </div>
      <Field
        label="Password"
        htmlFor="password"
        error={issue('password')}
        hint="At least 12 characters. A few unrelated words together are easy to remember."
      >
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={200}
          className={textInputClass}
          {...invalid('password')}
        />
      </Field>
      {/* People never see this field. Bots that fill in every field do. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <label className="flex items-start gap-2 text-body-sm text-ink">
          <input
            type="checkbox"
            name="agree"
            className="mt-0.5 size-4 shrink-0 accent-brand"
            {...invalid('agree')}
          />
          I run or work for the institution I will list, and the details I give are true.
        </label>
        {issue('agree') && (
          <p id="agree-error" className="mt-1 text-caption text-danger">
            {issue('agree')}
          </p>
        )}
      </div>
      {state.error && (
        <p role="alert" className="text-body-sm text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={buttonClass('primary', 'md', 'w-full')}>
        {pending ? 'Creating your account…' : 'Create account'}
      </button>
      <p className="text-caption text-ink-subtle">
        We use your phone number and email only to check your listing and to reach you about it.
        They are not shown on the site.
      </p>
    </form>
  );
}
