'use server';

import type {
  AdminClaim,
  AdminInstitutionDetail,
  AdminOwner,
  AdminMedia,
  AdminUser,
  AuthTokens,
  CreatedAdminUser,
  MediaKind,
  UploadTicket,
} from '@search100/contracts';
import { cookies } from 'next/headers';
import { redirect, unstable_rethrow } from 'next/navigation';
import { api, ApiError, clientHeaders, type Issue } from './api';
import { config } from './config';
import { ACCESS_COOKIE, REFRESH_COOKIE, expiredCookieOptions, safeNextPath, sessionCookies } from './session';

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; message: string; issues: Issue[] };

/** Runs one API call for a client component and turns failures into a message it can show. */
async function attempt<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ApiError) return { ok: false, message: error.message, issues: error.issues };
    return { ok: false, message: 'Could not reach the server. Check your connection and try again.', issues: [] };
  }
}

const positive = (value: number) => {
  if (!Number.isInteger(value) || value <= 0) throw new ApiError(400, 'Invalid id.');
  return value;
};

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
    const response = await fetch(`${config.apiUrl}/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await clientHeaders()) },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      const error =
        response.status === 429
          ? (body?.message ?? 'Too many attempts. Try again in 15 minutes.')
          : response.status === 400
            ? 'Enter a valid email address.'
            : response.status === 401
              ? 'That email and password do not match an active account.'
              : 'Could not sign in. Try again in a moment.';
      return { error, email };
    }
    tokens = (await response.json()) as AuthTokens;
  } catch {
    return { error: 'Could not reach the server. Try again in a moment.', email };
  }

  const store = await cookies();
  for (const cookie of sessionCookies(tokens)) store.set(cookie.name, cookie.value, cookie.options);
  redirect(next);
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

export async function changePassword(currentPassword: string, newPassword: string): Promise<ActionResult> {
  const refreshToken = (await cookies()).get(REFRESH_COOKIE)?.value;
  return attempt(async () => {
    await api('/auth/password', { method: 'POST', body: { currentPassword, newPassword, refreshToken } });
    return null;
  });
}

// ───────────────────────── Listings ─────────────────────────

/** Creates a draft and opens it, or saves changes to an existing listing. */
export async function saveListing(id: number | null, payload: Record<string, unknown>): Promise<ActionResult<AdminInstitutionDetail>> {
  if (id === null) {
    const result = await attempt(() => api<AdminInstitutionDetail>('/admin/institutions', { method: 'POST', body: payload }));
    if (result.ok) redirect(`/listings/${result.data.id}?created=1`);
    return result;
  }
  return attempt(() => api<AdminInstitutionDetail>(`/admin/institutions/${positive(id)}`, { method: 'PATCH', body: payload }));
}

export async function setPublished(id: number, published: boolean): Promise<ActionResult<AdminInstitutionDetail>> {
  return attempt(() =>
    api<AdminInstitutionDetail>(`/admin/institutions/${positive(id)}/${published ? 'publish' : 'unpublish'}`, { method: 'POST' }),
  );
}

export async function setVerified(id: number, verified: boolean): Promise<ActionResult<AdminInstitutionDetail>> {
  return attempt(() => api<AdminInstitutionDetail>(`/admin/institutions/${positive(id)}/verify`, { method: 'POST', body: { verified } }));
}

export async function archiveListing(id: number): Promise<ActionResult> {
  const result = await attempt(async () => {
    await api(`/admin/institutions/${positive(id)}/archive`, { method: 'POST' });
    return null;
  });
  if (result.ok) redirect('/listings?archived=1');
  return result;
}

// ───────────────────────── Photos and videos ─────────────────────────

export async function startUpload(
  institutionId: number,
  file: { kind: MediaKind; fileName: string; contentType: string; size: number },
): Promise<ActionResult<UploadTicket>> {
  return attempt(() => api<UploadTicket>(`/admin/institutions/${positive(institutionId)}/media`, { method: 'POST', body: file }));
}

export async function completeUpload(mediaId: number): Promise<ActionResult<AdminMedia>> {
  return attempt(() => api<AdminMedia>(`/admin/media/${positive(mediaId)}/complete`, { method: 'POST' }));
}

export async function listMedia(institutionId: number): Promise<ActionResult<AdminMedia[]>> {
  return attempt(() => api<AdminMedia[]>(`/admin/institutions/${positive(institutionId)}/media`));
}

export async function updateMediaAlt(mediaId: number, alt: string): Promise<ActionResult<AdminMedia>> {
  return attempt(() => api<AdminMedia>(`/admin/media/${positive(mediaId)}`, { method: 'PATCH', body: { alt: alt.trim() || null } }));
}

export async function deleteMedia(mediaId: number): Promise<ActionResult> {
  return attempt(async () => {
    await api(`/admin/media/${positive(mediaId)}`, { method: 'DELETE' });
    return null;
  });
}

export async function reorderMedia(institutionId: number, kind: 'GALLERY' | 'VIDEO', ids: number[]): Promise<ActionResult<AdminMedia[]>> {
  return attempt(() =>
    api<AdminMedia[]>(`/admin/institutions/${positive(institutionId)}/media/order`, { method: 'POST', body: { kind, ids } }),
  );
}

// ───────────────────────── Team ─────────────────────────

export async function addTeamMember(input: { name: string; email: string; role: string }): Promise<ActionResult<CreatedAdminUser>> {
  return attempt(() =>
    api<CreatedAdminUser>('/admin/team/users', { method: 'POST', body: { name: input.name, email: input.email, roles: [input.role] } }),
  );
}

export async function updateTeamMember(
  userId: number,
  input: { role?: string; isActive?: boolean },
): Promise<ActionResult<AdminUser>> {
  return attempt(() =>
    api<AdminUser>(`/admin/team/users/${positive(userId)}`, {
      method: 'PATCH',
      body: { ...(input.role ? { roles: [input.role] } : {}), ...(input.isActive !== undefined ? { isActive: input.isActive } : {}) },
    }),
  );
}

export async function resetTeamPassword(userId: number): Promise<ActionResult<CreatedAdminUser>> {
  return attempt(() => api<CreatedAdminUser>(`/admin/team/users/${positive(userId)}/password`, { method: 'POST' }));
}

// ───────────────────────── Owners ─────────────────────────

export async function decideClaim(claimId: number, decision: 'approve' | 'reject', note: string): Promise<ActionResult<AdminClaim>> {
  const path = decision === 'approve' ? 'approve' : 'reject';
  return attempt(() =>
    api<AdminClaim>(`/admin/claims/${positive(claimId)}/${path}`, { method: 'POST', body: note.trim() ? { note: note.trim() } : {} }),
  );
}

export async function setOwnerActive(userId: number, isActive: boolean): Promise<ActionResult<AdminOwner>> {
  return attempt(() => api<AdminOwner>(`/admin/owners/${positive(userId)}`, { method: 'PATCH', body: { isActive } }));
}

export async function resetOwnerPassword(userId: number): Promise<ActionResult<CreatedAdminUser>> {
  return attempt(() => api<CreatedAdminUser>(`/admin/owners/${positive(userId)}/password`, { method: 'POST' }));
}

export async function removeOwnerAccess(userId: number, institutionId: number): Promise<ActionResult<AdminOwner>> {
  return attempt(() =>
    api<AdminOwner>(`/admin/owners/${positive(userId)}/listings/${positive(institutionId)}`, { method: 'DELETE' }),
  );
}
