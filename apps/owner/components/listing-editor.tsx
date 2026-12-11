'use client';

import type { AdminOptions, OwnerListingDetail } from '@search100/contracts';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition, type ReactNode } from 'react';
import { saveListing } from '@/lib/actions';
import {
  FEE_PERIODS,
  OWNERSHIP_TYPES,
  SOCIAL_NETWORKS,
  attributeDefinitions,
  errorsFromIssues,
  listingCategoryIds,
  rowKey,
  snapshot,
  toForm,
  toPayload,
  type AttributeDefinition,
  type FieldErrors,
  type ListingForm,
} from '@/lib/listing-form';
import { PlusIcon, TrashIcon } from './icons';
import { buttonClass, Card, Field, selectClass, textareaClass, textInputClass } from './ui';

const SOCIAL_LABEL = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X (Twitter)',
};
const MAX_HOURS_ROWS = 10;
const MAX_COURSES = 60;

/**
 * The owner's editor. Details owners know best (description, contacts, fees, hours,
 * facilities, courses) save straight to the live page. The basics are open only until
 * the listing is first published; after that our team changes them.
 */
export function ListingEditor({
  listing,
  options,
}: {
  listing: OwnerListingDetail;
  options: AdminOptions;
}) {
  const router = useRouter();
  const basics = listing.canEditBasics;
  const [form, setForm] = useState(() => toForm(listing, options));
  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshot(form));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<{ tone: 'danger' | 'success'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = snapshot(form) !== savedSnapshot;

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = <K extends keyof ListingForm>(key: K, value: ListingForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (message?.tone === 'success') setMessage(null);
  };

  const city = options.cities.find((c) => String(c.id) === form.cityId) ?? options.cities[0];
  const area = city?.areas.find((a) => String(a.id) === form.areaId);
  const categoryIds = useMemo(() => listingCategoryIds(form, options), [form, options]);
  const attributes = useMemo(
    () => attributeDefinitions(categoryIds, options),
    [categoryIds, options],
  );
  const coursesByKind = useMemo(() => groupBy(options.courses, (c) => c.kind), [options.courses]);

  function showErrors(next: FieldErrors, text: string) {
    setErrors(next);
    setMessage({ tone: 'danger', text });
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
    );
  }

  function save() {
    const built = toPayload(form, options, { basics });
    if (built.errors) return showErrors(built.errors, 'Some fields need attention.');
    setErrors({});
    setMessage(null);
    startTransition(async () => {
      const result = await saveListing(listing.id, built.payload);
      if (!result) return;
      if (!result.ok) {
        const fieldErrors = errorsFromIssues(result.issues);
        return showErrors(
          fieldErrors,
          Object.keys(fieldErrors).length ? 'Some fields need attention.' : result.message,
        );
      }
      const next = toForm(result.data, options);
      setForm(next);
      setSavedSnapshot(snapshot(next));
      setMessage({
        tone: 'success',
        text:
          result.data.publicationStatus === 'PUBLISHED'
            ? 'Saved. Your page on the site updates within a few seconds.'
            : 'Saved. Our team checks the listing before it goes on the site.',
      });
      router.refresh();
    });
  }

  const err = (key: string) => errors[key] ?? null;
  const input = (key: string) => ({
    id: `f-${key}`,
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `f-${key}-error` : undefined,
  });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) save();
      }}
      aria-label="Listing details"
    >
      <div className="space-y-6">
        {!basics && (
          <p className="rounded-md border border-line bg-bg px-4 py-3 text-body-sm text-ink-muted">
            The name, kind of institution, address and boards decide where your listing appears, so
            our team changes them. To change one, write to us with what it should be. Everything
            else here you can change yourself.
          </p>
        )}
        <Card title="Basics" id="basics">
          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset disabled={!basics} className="contents">
              <Field label="Name" htmlFor="f-name" error={err('name')} className="sm:col-span-2">
                <input
                  {...input('name')}
                  value={form.name}
                  onChange={(e) => set('name', e.target.value)}
                  maxLength={200}
                  required
                  className={textInputClass}
                />
              </Field>
              <Field
                label="Kind of institution"
                htmlFor="f-primaryCategoryId"
                error={err('primaryCategoryId')}
              >
                <select
                  {...input('primaryCategoryId')}
                  value={form.primaryCategoryId}
                  onChange={(e) => set('primaryCategoryId', e.target.value)}
                  className={selectClass}
                >
                  <option value="">Choose…</option>
                  {options.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.singular}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Ownership"
                htmlFor="f-ownershipType"
                optional
                error={err('ownershipType')}
              >
                <select
                  {...input('ownershipType')}
                  value={form.ownershipType}
                  onChange={(e) => set('ownershipType', e.target.value)}
                  className={selectClass}
                >
                  <option value="">Not known</option>
                  {OWNERSHIP_TYPES.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
            </fieldset>
            <Field
              label="Year established"
              htmlFor="f-establishedYear"
              optional
              error={err('establishedYear')}
            >
              <input
                {...input('establishedYear')}
                value={form.establishedYear}
                onChange={(e) => set('establishedYear', e.target.value)}
                inputMode="numeric"
                maxLength={4}
                className={textInputClass}
              />
            </Field>
            <fieldset disabled={!basics} className="contents">
              <div className="sm:col-span-2">
                <CheckboxGroup
                  legend="Also list under"
                  hint="Parent categories are added automatically."
                  items={options.categories
                    .filter((c) => String(c.id) !== form.primaryCategoryId)
                    .map((c) => ({ id: c.id, label: c.name }))}
                  selected={form.extraCategoryIds}
                  onChange={(ids) => set('extraCategoryIds', ids)}
                  error={err('categoryIds')}
                />
              </div>
            </fieldset>
            <Field
              label="Summary"
              htmlFor="f-shortDescription"
              optional
              error={err('shortDescription')}
              hint={`One or two sentences for search results and link previews. ${form.shortDescription.length}/300`}
              className="sm:col-span-2"
            >
              <textarea
                {...input('shortDescription')}
                value={form.shortDescription}
                onChange={(e) => set('shortDescription', e.target.value)}
                maxLength={300}
                rows={2}
                className={textareaClass}
              />
            </Field>
            <Field
              label="Description"
              htmlFor="f-description"
              optional
              error={err('description')}
              hint="Plain text. Leave a blank line between paragraphs."
              className="sm:col-span-2"
            >
              <textarea
                {...input('description')}
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
                maxLength={20000}
                rows={8}
                className={textareaClass}
              />
            </Field>
          </div>
        </Card>

        <Card
          title="Address"
          id="address"
          description={
            listing.latitude === null ? 'Our team places the pin on the map.' : undefined
          }
        >
          <fieldset disabled={!basics} className="grid gap-4 sm:grid-cols-2">
            <Field label="City" htmlFor="f-cityId">
              <select
                id="f-cityId"
                value={form.cityId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, cityId: e.target.value, areaId: '', localityId: '' }))
                }
                disabled={options.cities.length < 2}
                className={selectClass}
              >
                {options.cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Area" htmlFor="f-areaId" error={err('areaId')}>
              <select
                {...input('areaId')}
                value={form.areaId}
                onChange={(e) => setForm((f) => ({ ...f, areaId: e.target.value, localityId: '' }))}
                className={selectClass}
              >
                <option value="">Choose…</option>
                {city?.areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Locality" htmlFor="f-localityId" optional error={err('localityId')}>
              <select
                {...input('localityId')}
                value={form.localityId}
                onChange={(e) => set('localityId', e.target.value)}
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
            <Field label="PIN code" htmlFor="f-pinCode" optional error={err('pinCode')}>
              <input
                {...input('pinCode')}
                value={form.pinCode}
                onChange={(e) => set('pinCode', e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="off"
                className={textInputClass}
              />
            </Field>
            <Field
              label="Street address"
              htmlFor="f-addressLine"
              error={err('addressLine')}
              className="sm:col-span-2"
              hint="Building, street and landmark. The area and city are added after it."
            >
              <input
                {...input('addressLine')}
                value={form.addressLine}
                onChange={(e) => set('addressLine', e.target.value)}
                maxLength={300}
                className={textInputClass}
              />
            </Field>
          </fieldset>
        </Card>

        <Card
          title="Contact"
          id="contact"
          description="Visitors call, WhatsApp or open the website straight from the listing. A listing needs at least one before it can be published."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone" htmlFor="f-phone" optional error={err('phone')}>
              <input
                {...input('phone')}
                value={form.phone}
                onChange={(e) => set('phone', e.target.value)}
                type="tel"
                placeholder="+91 40 1234 5678"
                className={textInputClass}
              />
            </Field>
            <Field label="WhatsApp" htmlFor="f-whatsapp" optional error={err('whatsapp')}>
              <input
                {...input('whatsapp')}
                value={form.whatsapp}
                onChange={(e) => set('whatsapp', e.target.value)}
                type="tel"
                placeholder="+91 98765 43210"
                className={textInputClass}
              />
            </Field>
            <Field label="Email" htmlFor="f-email" optional error={err('email')}>
              <input
                {...input('email')}
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
                type="email"
                className={textInputClass}
              />
            </Field>
            <Field label="Website" htmlFor="f-website" optional error={err('website')}>
              <input
                {...input('website')}
                value={form.website}
                onChange={(e) => set('website', e.target.value)}
                type="url"
                placeholder="https://"
                className={textInputClass}
              />
            </Field>
          </div>
          <details
            className="mt-4 group"
            open={SOCIAL_NETWORKS.some((n) => form.social[n] || errors[`social.${n}`])}
          >
            <summary className="cursor-pointer text-label text-brand">Social media links</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {SOCIAL_NETWORKS.map((network) => (
                <Field
                  key={network}
                  label={SOCIAL_LABEL[network]}
                  htmlFor={`f-social.${network}`}
                  optional
                  error={err(`social.${network}`)}
                >
                  <input
                    {...input(`social.${network}`)}
                    value={form.social[network]}
                    onChange={(e) => set('social', { ...form.social, [network]: e.target.value })}
                    type="url"
                    placeholder="https://"
                    className={textInputClass}
                  />
                </Field>
              ))}
            </div>
          </details>
        </Card>

        <Card
          title="Fees and admissions"
          id="fees"
          description="Shown as a range, like “₹85,000 to ₹1.2 lakh a year”. Leave empty if not known."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Fee from (₹)" htmlFor="f-feeMin" optional error={err('feeMin')}>
              <input
                {...input('feeMin')}
                value={form.feeMin}
                onChange={(e) => set('feeMin', e.target.value)}
                inputMode="numeric"
                className={textInputClass}
              />
            </Field>
            <Field label="Fee up to (₹)" htmlFor="f-feeMax" optional error={err('feeMax')}>
              <input
                {...input('feeMax')}
                value={form.feeMax}
                onChange={(e) => set('feeMax', e.target.value)}
                inputMode="numeric"
                className={textInputClass}
              />
            </Field>
            <Field label="Charged" htmlFor="f-feePeriod" error={err('feePeriod')}>
              <select
                {...input('feePeriod')}
                value={form.feePeriod}
                onChange={(e) => set('feePeriod', e.target.value)}
                className={selectClass}
              >
                {FEE_PERIODS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
            <label className="flex h-10 items-center gap-2 text-body-sm text-ink">
              <input
                type="checkbox"
                checked={form.admissionsOpen}
                onChange={(e) => set('admissionsOpen', e.target.checked)}
                className="size-4 accent-brand"
              />
              Admissions are open
            </label>
            {form.admissionsOpen && (
              <Field
                label="Admissions close on"
                htmlFor="f-admissionsCloseOn"
                optional
                error={err('admissionsCloseOn')}
              >
                <input
                  {...input('admissionsCloseOn')}
                  type="date"
                  value={form.admissionsCloseOn}
                  onChange={(e) => set('admissionsCloseOn', e.target.value)}
                  className={textInputClass}
                />
              </Field>
            )}
          </div>
        </Card>

        {attributes.length > 0 && (
          <Card
            title="Category details"
            id="details"
            description="Fields that depend on the kind of institution. Fill in what you know."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {attributes.map((definition) => (
                <AttributeInput
                  key={definition.id}
                  definition={definition}
                  value={form.attributes[String(definition.id)]}
                  error={err(`attributes.${definition.id}`)}
                  onChange={(value) =>
                    set('attributes', { ...form.attributes, [String(definition.id)]: value })
                  }
                />
              ))}
            </div>
          </Card>
        )}

        <Card title="Boards and facilities" id="facilities">
          <div className="space-y-5">
            <fieldset disabled={!basics}>
              <CheckboxGroup
                legend="Boards"
                items={options.boards.map((b) => ({
                  id: b.id,
                  label: b.shortName === b.name ? b.name : `${b.shortName} (${b.name})`,
                }))}
                selected={form.boardIds}
                onChange={(ids) => set('boardIds', ids)}
                error={err('boardIds')}
              />
            </fieldset>
            <CheckboxGroup
              legend="Facilities"
              items={options.facilities.map((f) => ({ id: f.id, label: f.name }))}
              selected={form.facilityIds}
              onChange={(ids) => set('facilityIds', ids)}
              error={err('facilityIds')}
            />
          </div>
        </Card>

        <Card
          title="Courses"
          id="courses"
          description="For colleges and coaching centres: each course with its own fees, length and seats."
          actions={
            <button
              type="button"
              onClick={() =>
                set('courses', [
                  ...form.courses,
                  {
                    key: rowKey(),
                    courseId: '',
                    feeMin: '',
                    feeMax: '',
                    feePeriod: 'YEAR',
                    durationMonths: '',
                    seats: '',
                  },
                ])
              }
              disabled={form.courses.length >= MAX_COURSES}
              className={buttonClass('secondary', 'sm')}
            >
              <PlusIcon width={15} height={15} />
              Add a course
            </button>
          }
        >
          {form.courses.length === 0 ? (
            <p className="text-body-sm text-ink-muted">No courses added.</p>
          ) : (
            <ul className="space-y-3">
              {form.courses.map((row, index) => {
                const update = (patch: Partial<typeof row>) =>
                  set(
                    'courses',
                    form.courses.map((r) => (r.key === row.key ? { ...r, ...patch } : r)),
                  );
                const rowError = (field: string) => err(`courses.${index}.${field}`);
                return (
                  <li
                    key={row.key}
                    className="grid gap-2 rounded-md border border-line p-3 sm:grid-cols-[minmax(0,2fr)_repeat(5,minmax(0,1fr))_auto] sm:items-end"
                  >
                    <Field
                      label="Course"
                      htmlFor={`f-courses.${index}.courseId`}
                      error={rowError('courseId')}
                    >
                      <select
                        {...input(`courses.${index}.courseId`)}
                        value={row.courseId}
                        onChange={(e) => update({ courseId: e.target.value })}
                        className={selectClass}
                      >
                        <option value="">Choose…</option>
                        {Object.entries(coursesByKind).map(([kind, courses]) => (
                          <optgroup key={kind} label={kind}>
                            {courses.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </Field>
                    <Field
                      label="Fee from"
                      htmlFor={`f-courses.${index}.feeMin`}
                      error={rowError('feeMin')}
                    >
                      <input
                        {...input(`courses.${index}.feeMin`)}
                        value={row.feeMin}
                        onChange={(e) => update({ feeMin: e.target.value })}
                        inputMode="numeric"
                        className={textInputClass}
                      />
                    </Field>
                    <Field
                      label="Fee up to"
                      htmlFor={`f-courses.${index}.feeMax`}
                      error={rowError('feeMax')}
                    >
                      <input
                        {...input(`courses.${index}.feeMax`)}
                        value={row.feeMax}
                        onChange={(e) => update({ feeMax: e.target.value })}
                        inputMode="numeric"
                        className={textInputClass}
                      />
                    </Field>
                    <Field label="Charged" htmlFor={`f-courses.${index}.feePeriod`}>
                      <select
                        id={`f-courses.${index}.feePeriod`}
                        value={row.feePeriod}
                        onChange={(e) => update({ feePeriod: e.target.value })}
                        className={selectClass}
                      >
                        {FEE_PERIODS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      label="Months"
                      htmlFor={`f-courses.${index}.durationMonths`}
                      error={rowError('durationMonths')}
                    >
                      <input
                        {...input(`courses.${index}.durationMonths`)}
                        value={row.durationMonths}
                        onChange={(e) => update({ durationMonths: e.target.value })}
                        inputMode="numeric"
                        className={textInputClass}
                      />
                    </Field>
                    <Field
                      label="Seats"
                      htmlFor={`f-courses.${index}.seats`}
                      error={rowError('seats')}
                    >
                      <input
                        {...input(`courses.${index}.seats`)}
                        value={row.seats}
                        onChange={(e) => update({ seats: e.target.value })}
                        inputMode="numeric"
                        className={textInputClass}
                      />
                    </Field>
                    <button
                      type="button"
                      onClick={() =>
                        set(
                          'courses',
                          form.courses.filter((r) => r.key !== row.key),
                        )
                      }
                      className={buttonClass('ghost', 'md', 'px-2.5')}
                      aria-label={`Remove course ${index + 1}`}
                    >
                      <TrashIcon width={16} height={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          title="Opening hours"
          id="hours"
          actions={
            <button
              type="button"
              onClick={() => set('hours', [...form.hours, { key: rowKey(), days: '', hours: '' }])}
              disabled={form.hours.length >= MAX_HOURS_ROWS}
              className={buttonClass('secondary', 'sm')}
            >
              <PlusIcon width={15} height={15} />
              Add a row
            </button>
          }
        >
          {err('hours') && <p className="mb-3 text-caption text-danger">{err('hours')}</p>}
          {form.hours.length === 0 ? (
            <p className="text-body-sm text-ink-muted">Not shown on the listing.</p>
          ) : (
            <ul className="space-y-2">
              {form.hours.map((row, index) => {
                const update = (patch: Partial<typeof row>) =>
                  set(
                    'hours',
                    form.hours.map((r) => (r.key === row.key ? { ...r, ...patch } : r)),
                  );
                return (
                  <li
                    key={row.key}
                    className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2"
                  >
                    <input
                      aria-label={`Days, row ${index + 1}`}
                      value={row.days}
                      onChange={(e) => update({ days: e.target.value })}
                      placeholder="Monday to Friday"
                      maxLength={40}
                      className={textInputClass}
                    />
                    <input
                      aria-label={`Hours, row ${index + 1}`}
                      value={row.hours}
                      onChange={(e) => update({ hours: e.target.value })}
                      placeholder="8:00 am to 3:30 pm"
                      maxLength={80}
                      className={textInputClass}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        set(
                          'hours',
                          form.hours.filter((r) => r.key !== row.key),
                        )
                      }
                      className={buttonClass('ghost', 'md', 'px-2.5')}
                      aria-label={`Remove row ${index + 1}`}
                    >
                      <TrashIcon width={16} height={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="sticky bottom-0 z-20 mt-6 -mx-4 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p
            role="status"
            aria-live="polite"
            className={`mr-auto text-body-sm ${message?.tone === 'danger' ? 'text-danger' : message ? 'text-success' : 'text-ink-muted'}`}
          >
            {message?.text ?? (dirty ? 'You have unsaved changes.' : 'All changes saved.')}
          </p>
          {dirty && (
            <button
              type="button"
              onClick={() => {
                const original = toForm(listing, options);
                setForm(original);
                setSavedSnapshot(snapshot(original));
                setErrors({});
                setMessage(null);
              }}
              className={buttonClass('ghost')}
            >
              Discard changes
            </button>
          )}
          <button type="submit" disabled={pending || !dirty} className={buttonClass('primary')}>
            {pending ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  );
}

function CheckboxGroup({
  legend,
  hint,
  items,
  selected,
  onChange,
  error,
}: {
  legend: string;
  hint?: string;
  items: { id: number; label: string }[];
  selected: number[];
  onChange: (ids: number[]) => void;
  error?: string | null;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-label text-ink">{legend}</legend>
      {hint && <p className="-mt-1 mb-2 text-caption text-ink-subtle">{hint}</p>}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
        {items.map((item) => (
          <label key={item.id} className="flex items-start gap-2 text-body-sm text-ink">
            <input
              type="checkbox"
              checked={selected.includes(item.id)}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...selected, item.id]
                    : selected.filter((id) => id !== item.id),
                )
              }
              className="mt-0.5 size-4 shrink-0 accent-brand"
            />
            {item.label}
          </label>
        ))}
      </div>
      {error && <p className="mt-1 text-caption text-danger">{error}</p>}
    </fieldset>
  );
}

function AttributeInput({
  definition,
  value,
  error,
  onChange,
}: {
  definition: AttributeDefinition;
  value: string | string[] | undefined;
  error: string | null;
  onChange: (value: string | string[]) => void;
}) {
  const id = `f-attributes.${definition.id}`;
  const label: ReactNode = definition.unit
    ? `${definition.label} (${definition.unit})`
    : definition.label;
  const invalid = error ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-error` } : {};
  const single = Array.isArray(value) ? (value[0] ?? '') : (value ?? '');

  if (definition.type === 'MULTI_SELECT') {
    const selected = Array.isArray(value) ? value : value ? [value] : [];
    return (
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-label text-ink">{label}</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-1.5">
          {definition.options.map((option) => (
            <label key={option.value} className="flex items-center gap-2 text-body-sm text-ink">
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...selected, option.value]
                      : selected.filter((v) => v !== option.value),
                  )
                }
                className="size-4 accent-brand"
              />
              {option.label}
            </label>
          ))}
        </div>
        {error && (
          <p id={`${id}-error`} className="mt-1 text-caption text-danger">
            {error}
          </p>
        )}
      </fieldset>
    );
  }

  return (
    <Field label={label} htmlFor={id} optional={!definition.isRequired} error={error}>
      {definition.type === 'SELECT' || definition.type === 'BOOLEAN' ? (
        <select
          id={id}
          value={single}
          onChange={(e) => onChange(e.target.value)}
          className={selectClass}
          {...invalid}
        >
          <option value="">Not set</option>
          {(definition.type === 'BOOLEAN'
            ? [
                { value: 'yes', label: 'Yes' },
                { value: 'no', label: 'No' },
              ]
            : definition.options
          ).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          value={single}
          onChange={(e) => onChange(e.target.value)}
          inputMode={definition.type === 'NUMBER' ? 'decimal' : undefined}
          maxLength={200}
          className={textInputClass}
          {...invalid}
        />
      )}
    </Field>
  );
}

function groupBy<T>(items: T[], key: (item: T) => string): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  for (const item of items) (groups[key(item)] ??= []).push(item);
  return groups;
}
