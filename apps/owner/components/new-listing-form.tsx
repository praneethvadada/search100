'use client';

import type { AdminOptions } from '@search100/contracts';
import { useState, useTransition, type FormEvent } from 'react';
import { submitListing } from '@/lib/actions';
import { errorsFromIssues, normaliseUrl, type FieldErrors } from '@/lib/listing-form';
import { buttonClass, Card, Field, selectClass, textareaClass, textInputClass } from './ui';

/** The essentials of a new listing. The rest is added on the listing's page once it exists. */
export function NewListingForm({ options }: { options: AdminOptions }) {
  const [cityId, setCityId] = useState(String(options.cities[0]?.id ?? ''));
  const [areaId, setAreaId] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const city = options.cities.find((c) => String(c.id) === cityId) ?? options.cities[0];
  const area = city?.areas.find((a) => String(a.id) === areaId);
  const err = (key: string) => errors[key] ?? null;
  const invalid = (key: string) =>
    errors[key] ? { 'aria-invalid': true as const, 'aria-describedby': `n-${key}-error` } : {};

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? '').trim();
    const local: FieldErrors = {};
    if (text('name').length < 3) local.name = 'Enter the full name, as on the signboard.';
    if (!text('primaryCategoryId'))
      local.primaryCategoryId = 'Choose what kind of institution this is.';
    if (!text('areaId')) local.areaId = 'Choose the area.';
    if (text('addressLine').length < 5)
      local.addressLine = 'Enter the building, street and a landmark.';
    if (!text('phone'))
      local.phone = 'Enter the institution’s phone number. Our team calls it to check.';
    if (Object.keys(local).length) {
      setErrors(local);
      setMessage('Some fields need attention.');
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    const orNull = (key: string) => text(key) || null;
    const payload = {
      name: text('name'),
      primaryCategoryId: Number(text('primaryCategoryId')),
      areaId: Number(text('areaId')),
      localityId: text('localityId') ? Number(text('localityId')) : null,
      addressLine: text('addressLine'),
      pinCode: orNull('pinCode'),
      phone: text('phone'),
      whatsapp: orNull('whatsapp'),
      email: orNull('email'),
      website: orNull('website') ? normaliseUrl(text('website')) : null,
      shortDescription: orNull('shortDescription'),
      boardIds: data.getAll('boardIds').map(Number),
    };
    setErrors({});
    setMessage(null);
    startTransition(async () => {
      // On success the new listing's page opens.
      const result = await submitListing(payload);
      if (!result || result.ok) return;
      const fieldErrors = errorsFromIssues(result.issues);
      setErrors(fieldErrors);
      setMessage(Object.keys(fieldErrors).length ? 'Some fields need attention.' : result.message);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl space-y-6">
      <Card title="The institution" id="institution">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Name"
            htmlFor="n-name"
            error={err('name')}
            hint="As on the signboard, e.g. “Sunrise High School”."
            className="sm:col-span-2"
          >
            <input
              id="n-name"
              name="name"
              required
              maxLength={200}
              className={textInputClass}
              {...invalid('name')}
            />
          </Field>
          <Field
            label="Kind of institution"
            htmlFor="n-primaryCategoryId"
            error={err('primaryCategoryId')}
          >
            <select
              id="n-primaryCategoryId"
              name="primaryCategoryId"
              defaultValue=""
              className={selectClass}
              {...invalid('primaryCategoryId')}
            >
              <option value="">Choose…</option>
              {options.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.singular}
                </option>
              ))}
            </select>
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-label text-ink">
              Boards <span className="font-normal text-ink-subtle">(optional, for schools)</span>
            </legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
              {options.boards.map((b) => (
                <label key={b.id} className="flex items-center gap-2 text-body-sm text-ink">
                  <input
                    type="checkbox"
                    name="boardIds"
                    value={b.id}
                    className="size-4 accent-brand"
                  />
                  {b.shortName}
                </label>
              ))}
            </div>
          </fieldset>
          <Field
            label="Summary"
            htmlFor="n-shortDescription"
            optional
            error={err('shortDescription')}
            hint="One or two sentences: what you teach, and to whom."
            className="sm:col-span-2"
          >
            <textarea
              id="n-shortDescription"
              name="shortDescription"
              rows={2}
              maxLength={300}
              className={textareaClass}
              {...invalid('shortDescription')}
            />
          </Field>
        </div>
      </Card>

      <Card title="Address" id="address">
        <div className="grid gap-4 sm:grid-cols-2">
          {options.cities.length > 1 && (
            <Field label="City" htmlFor="n-cityId">
              <select
                id="n-cityId"
                value={cityId}
                onChange={(e) => {
                  setCityId(e.target.value);
                  setAreaId('');
                }}
                className={selectClass}
              >
                {options.cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field
            label="Area"
            htmlFor="n-areaId"
            error={err('areaId')}
            hint={options.cities.length === 1 ? `In ${city?.name}.` : undefined}
          >
            <select
              id="n-areaId"
              name="areaId"
              value={areaId}
              onChange={(e) => setAreaId(e.target.value)}
              className={selectClass}
              {...invalid('areaId')}
            >
              <option value="">Choose…</option>
              {city?.areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Locality" htmlFor="n-localityId" optional>
            <select
              id="n-localityId"
              name="localityId"
              key={areaId}
              defaultValue=""
              disabled={!area || area.localities.length === 0}
              className={selectClass}
            >
              <option value="">
                {area && area.localities.length === 0 ? 'None listed for this area' : 'Not set'}
              </option>
              {area?.localities.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Street address"
            htmlFor="n-addressLine"
            error={err('addressLine')}
            hint="Building, street and a landmark."
            className="sm:col-span-2"
          >
            <input
              id="n-addressLine"
              name="addressLine"
              maxLength={300}
              className={textInputClass}
              {...invalid('addressLine')}
            />
          </Field>
          <Field label="PIN code" htmlFor="n-pinCode" optional error={err('pinCode')}>
            <input
              id="n-pinCode"
              name="pinCode"
              inputMode="numeric"
              maxLength={6}
              pattern="[0-9]{6}"
              className={textInputClass}
              {...invalid('pinCode')}
            />
          </Field>
        </div>
      </Card>

      <Card
        title="Contact"
        id="contact"
        description="Shown on the listing, so families can reach you."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Phone"
            htmlFor="n-phone"
            error={err('phone')}
            hint="The office number. Our team calls it to check the listing."
          >
            <input
              id="n-phone"
              name="phone"
              type="tel"
              placeholder="+91 40 1234 5678"
              className={textInputClass}
              {...invalid('phone')}
            />
          </Field>
          <Field label="WhatsApp" htmlFor="n-whatsapp" optional error={err('whatsapp')}>
            <input
              id="n-whatsapp"
              name="whatsapp"
              type="tel"
              placeholder="+91 98765 43210"
              className={textInputClass}
              {...invalid('whatsapp')}
            />
          </Field>
          <Field label="Email" htmlFor="n-email" optional error={err('email')}>
            <input
              id="n-email"
              name="email"
              type="email"
              maxLength={160}
              className={textInputClass}
              {...invalid('email')}
            />
          </Field>
          <Field label="Website" htmlFor="n-website" optional error={err('website')}>
            <input
              id="n-website"
              name="website"
              type="url"
              placeholder="https://"
              maxLength={300}
              className={textInputClass}
              {...invalid('website')}
            />
          </Field>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass('primary')}>
          {pending ? 'Sending…' : 'Send to our team'}
        </button>
        <p
          role="status"
          aria-live="polite"
          className={`text-body-sm ${message ? 'text-danger' : 'text-ink-muted'}`}
        >
          {message ?? 'Nothing shows on the site until our team has checked it.'}
        </p>
      </div>
    </form>
  );
}
