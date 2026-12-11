'use server';

import type {
  AdminMedia,
  AuthTokens,
  ClaimableListing,
  MediaKind,
  OwnerAccount,
  OwnerClaim,
  OwnerListingDetail,
  OwnerRole,
  UploadTicket,
} from '@search100/contracts';
import { cookies } from 'next/headers';
import { redirect, unstable_rethrow } from 'next/navigation';
import { api, ApiError, clientHeaders, type Issue } from './api';
import { config } from './config';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  expiredCookieOptions,
  safeNextPath,
  sessionCookies,
} from './session';

export type ActionResult<T = null> =
  { ok: true; data: T } | { ok: false; message: string; issues: Issue[] };

/** Runs one API call for a client component and turns failures into a message it can show. */
async function attempt<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ApiError)
      return { ok: false, message: error.message, issues: error.issues };
    return {
      ok: false,
      message: 'Could not reach the server. Check your connection and try again.',
      issues: [],
    };
  }
}

const positive = (value: number) => {
  if (!Number.isInteger(value) || value <= 0) throw new ApiError(400, 'Invalid id.');
  return value;
};

/** Calls an API route that needs no session (sign-in, sign-up). */
async function publicCall(path: string, body: unknown): Promise<Response> {
  return fetch(`${config.apiUrl}/v1${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(await clientHeaders()) },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
}

async function startSession(tokens: AuthTokens): Promise<void> {
  const store = await cookies();
  for (const cookie of sessionCookies(tokens)) store.set(cookie.name, cookie.value, cookie.options);
}

// ───────────────────────── Session ─────────────────────────

export interface SignInState {
  error: string | null;
  email: string;
}

export async function signIn(_: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  const next = safeNextPath(String(form.get('next') ?? ''));
  if (!email || !password) return { error: 'Enter your email address and password.', email };

  let tokens: AuthTokens;
  try {
    const response = await publicCall('/auth/login', { email, password, panel: 'owner' });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      const error =
        response.status === 429
          ? (body?.message ?? 'Too many attempts. Try again in 15 minutes.')
          : response.status === 400
            ? 'Enter a valid email address.'
            : response.status === 401
              ? 'That email and password do not match an owner account.'
              : 'Could not sign in. Try again in a moment.';
      return { error, email };
    }
    tokens = (await response.json()) as AuthTokens;
  } catch {
    return { error: 'Could not reach the server. Try again in a moment.', email };
  }
  await startSession(tokens);
  redirect(next);
}

export interface RegisterState {
  error: string | null;
  issues: Record<string, string>;
  values: { name: string; email: string; phone: string; businessName: string };
}

export async function register(_: RegisterState, form: FormData): Promise<RegisterState> {
  const values = {
    name: String(form.get('name') ?? '').trim(),
    email: String(form.get('email') ?? '').trim(),
    phone: String(form.get('phone') ?? '').trim(),
    businessName: String(form.get('businessName') ?? '').trim(),
  };
  const password = String(form.get('password') ?? '');
  const trap = String(form.get('website') ?? '');
  // Catch the obvious gaps here, all at once; the API checks the rest.
  const missing: Record<string, string> = {};
  if (values.name.length < 2) missing.name = registerMessage('name', 'Required');
  if (values.businessName.length < 2)
    missing.businessName = registerMessage('businessName', 'Required');
  if (!values.email.includes('@')) missing.email = registerMessage('email', 'Required');
  if (!/\d{6}/.test(values.phone.replace(/\D/g, '')))
    missing.phone = registerMessage('phone', 'Required');
  if (password.length < 12) missing.password = registerMessage('password', 'Required');
  if (form.get('agree') !== 'on')
    missing.agree = 'Confirm that you run or work for this institution.';
  if (Object.keys(missing).length) return { error: null, issues: missing, values };

  let tokens: AuthTokens;
  try {
    const response = await publicCall('/owner/register', {
      ...values,
      password,
      ...(trap ? { trap } : {}),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        message?: string;
        issues?: Issue[];
      } | null;
      const issues = Object.fromEntries(
        (body?.issues ?? []).map((i) => [i.path, registerMessage(i.path, i.message)]),
      );
      const error =
        response.status === 409
          ? 'There is already an account with this email address. Sign in instead.'
          : response.status === 429
            ? 'Too many sign-ups from this connection. Try again in an hour.'
            : Object.keys(issues).length
              ? null
              : 'Could not create the account. Try again in a moment.';
      return { error, issues: response.status === 409 ? {} : issues, values };
    }
    tokens = (await response.json()) as AuthTokens;
  } catch {
    return { error: 'Could not reach the server. Try again in a moment.', issues: {}, values };
  }
  await startSession(tokens);
  redirect('/?welcome=1');
}

function registerMessage(path: string, message: string): string {
  if (
    message !== 'Required' &&
    !message.startsWith('String must') &&
    !message.startsWith('Invalid')
  )
    return message;
  switch (path) {
    case 'name':
      return 'Enter your name.';
    case 'email':
      return 'Enter a valid email address.';
    case 'phone':
      return 'Enter a phone number with digits, like +91 98765 43210.';
    case 'businessName':
      return 'Enter the name of your institution or organisation.';
    case 'password':
      return 'Use at least 12 characters.';
    default:
      return message;
  }
}

export async function signOut(): Promise<void> {
  const store = await cookies();
  const refreshToken = store.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    await fetch(`${config.apiUrl}/v1/auth/logout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    }).catch(() => undefined);
  }
  store.set(ACCESS_COOKIE, '', expiredCookieOptions);
  store.set(REFRESH_COOKIE, '', expiredCookieOptions);
  redirect('/login');
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<ActionResult> {
  const refreshToken = (await cookies()).get(REFRESH_COOKIE)?.value;
  return attempt(async () => {
    await api('/auth/password', {
      method: 'POST',
      body: { currentPassword, newPassword, refreshToken },
    });
    return null;
  });
}

export async function updateAccount(input: {
  name: string;
  phone: string;
  businessName: string;
}): Promise<ActionResult<OwnerAccount>> {
  return attempt(() => api<OwnerAccount>('/owner/account', { method: 'PATCH', body: input }));
}

// ───────────────────────── Claims ─────────────────────────

export async function findListings(q: string): Promise<ActionResult<ClaimableListing[]>> {
  return attempt(() =>
    api<ClaimableListing[]>(`/owner/find?q=${encodeURIComponent(q.trim().slice(0, 100))}`),
  );
}

export async function claimListing(
  institutionId: number,
  role: OwnerRole,
  note: string,
): Promise<ActionResult<OwnerClaim>> {
  return attempt(() =>
    api<OwnerClaim>('/owner/claims', {
      method: 'POST',
      body: {
        institutionId: positive(institutionId),
        role,
        ...(note.trim() ? { note: note.trim() } : {}),
      },
    }),
  );
}

export async function withdrawClaim(claimId: number): Promise<ActionResult> {
  return attempt(async () => {
    await api(`/owner/claims/${positive(claimId)}/withdraw`, { method: 'POST' });
    return null;
  });
}

// ───────────────────────── Listings ─────────────────────────

/** Sends in a new listing and opens it, so photos and details can be added. */
export async function submitListing(
  payload: Record<string, unknown>,
): Promise<ActionResult<OwnerListingDetail>> {
  const result = await attempt(() =>
    api<OwnerListingDetail>('/owner/listings', { method: 'POST', body: payload }),
  );
  if (result.ok) redirect(`/listings/${result.data.id}?sent=1`);
  return result;
}

export async function saveListing(
  id: number,
  payload: Record<string, unknown>,
): Promise<ActionResult<OwnerListingDetail>> {
  return attempt(() =>
    api<OwnerListingDetail>(`/owner/listings/${positive(id)}`, { method: 'PATCH', body: payload }),
  );
}

// ───────────────────────── Photos and videos ─────────────────────────

export async function startUpload(
  institutionId: number,
  file: { kind: MediaKind; fileName: string; contentType: string; size: number },
): Promise<ActionResult<UploadTicket>> {
  return attempt(() =>
    api<UploadTicket>(`/owner/listings/${positive(institutionId)}/media`, {
      method: 'POST',
      body: file,
    }),
  );
}

export async function completeUpload(mediaId: number): Promise<ActionResult<AdminMedia>> {
  return attempt(() =>
    api<AdminMedia>(`/owner/media/${positive(mediaId)}/complete`, { method: 'POST' }),
  );
}

export async function listMedia(institutionId: number): Promise<ActionResult<AdminMedia[]>> {
  return attempt(() => api<AdminMedia[]>(`/owner/listings/${positive(institutionId)}/media`));
}

export async function updateMediaAlt(
  mediaId: number,
  alt: string,
): Promise<ActionResult<AdminMedia>> {
  return attempt(() =>
    api<AdminMedia>(`/owner/media/${positive(mediaId)}`, {
      method: 'PATCH',
      body: { alt: alt.trim() || null },
    }),
  );
}

export async function deleteMedia(mediaId: number): Promise<ActionResult> {
  return attempt(async () => {
    await api(`/owner/media/${positive(mediaId)}`, { method: 'DELETE' });
    return null;
  });
}

export async function reorderMedia(
  institutionId: number,
  kind: 'GALLERY' | 'VIDEO',
  ids: number[],
): Promise<ActionResult<AdminMedia[]>> {
  return attempt(() =>
    api<AdminMedia[]>(`/owner/listings/${positive(institutionId)}/media/order`, {
      method: 'POST',
      body: { kind, ids },
    }),
  );
}
