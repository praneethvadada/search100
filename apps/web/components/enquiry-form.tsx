'use client';

import { useRef, useState } from 'react';

export function EnquiryForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState('sending');

    const fd = new FormData(e.currentTarget);
    const body = {
      name: fd.get('name') as string,
      email: fd.get('email') as string,
      phone: (fd.get('phone') as string) || undefined,
      category: (fd.get('category') as string) || undefined,
      message: (fd.get('message') as string) || undefined,
    };

    try {
      const res = await fetch('/api/enquiry', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Failed');
      setState('sent');
      formRef.current?.reset();
    } catch {
      setState('error');
    }
  }

  if (state === 'sent') {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#CBE3E0]">
          <svg width="28" height="28" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} className="text-brand">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="text-[25px] font-extrabold tracking-[-0.02em] text-ink">Thank you!</h3>
        <p className="max-w-sm text-[15.5px] text-[#43605F]">
          Your enquiry has been submitted. We will get back to you within 24 hours.
        </p>
        <button
          type="button"
          onClick={() => setState('idle')}
          className="mt-2 font-bold text-brand underline underline-offset-[5px]"
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="grid grid-cols-2 gap-x-4 gap-y-5 text-[15px] font-semibold max-sm:grid-cols-1"
    >
      <label className="flex flex-col gap-1.5">
        Name <em className="text-[14px] font-semibold text-[#A62B12] not-italic">*</em>
        <input
          type="text"
          name="name"
          required
          className="min-h-[48px] rounded-[14px] border border-[#7E9A98] bg-white px-3 outline-none focus:border-brand"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        Email <em className="text-[14px] font-semibold text-[#A62B12] not-italic">*</em>
        <input
          type="email"
          name="email"
          required
          className="min-h-[48px] rounded-[14px] border border-[#7E9A98] bg-white px-3 outline-none focus:border-brand"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        Phone
        <input
          type="tel"
          name="phone"
          className="min-h-[48px] rounded-[14px] border border-[#7E9A98] bg-white px-3 outline-none focus:border-brand"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        Category
        <select
          name="category"
          className="min-h-[48px] rounded-[14px] border border-[#7E9A98] bg-white px-3 outline-none focus:border-brand"
        >
          <option value="">Select...</option>
          <option>Schools</option>
          <option>Colleges</option>
          <option>Coaching</option>
          <option>Training</option>
          <option>Tutors</option>
          <option>Hostels</option>
          <option>Study Abroad</option>
          <option>Other</option>
        </select>
      </label>
      <label className="col-span-full flex flex-col gap-1.5">
        Message
        <textarea
          name="message"
          rows={4}
          className="rounded-[14px] border border-[#7E9A98] bg-white p-3 outline-none focus:border-brand"
        />
      </label>
      <div className="col-span-full my-2 flex items-start gap-2.5 text-[15px] font-normal">
        <input type="checkbox" required className="mt-1 h-5 w-5 shrink-0" />
        <span className="text-[14px] font-semibold text-[#A62B12]">
          I agree to the terms and conditions and privacy policy.
        </span>
      </div>
      <div className="col-span-full mt-3">
        {state === 'error' && (
          <p className="mb-3 text-[14px] font-semibold text-[#A62B12]">
            Something went wrong. Please try again.
          </p>
        )}
        <button
          type="submit"
          disabled={state === 'sending'}
          className="inline-flex min-h-[46px] items-center rounded-[26px] bg-accent px-8 font-bold text-on-accent hover:brightness-95 disabled:opacity-60"
        >
          {state === 'sending' ? 'Sending...' : 'Send Enquiry'}
        </button>
      </div>
    </form>
  );
}
