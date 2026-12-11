import type { AdminInstitutionDetail, AdminOptions, CurrentUser } from '@search100/contracts';
import { cookies, headers } from 'next/headers';
import { notFound, redirect, unstable_rethrow } from 'next/navigation';
import { cache } from 'react';
import { config } from './config';
import { ACCESS_COOKIE } from './session';

export interface Issue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly issues: Issue[] = [],
  ) {
    super(message);
  }
}

/** The browser's address and user agent, so the API's sign-in log shows the real client. */
export async function clientHeaders(): Promise<Record<string, string>> {
  const incoming = await headers();
  const out: Record<string, string> = {};
  const forwardedFor = incoming.get('x-forwarded-for');
  const userAgent = incoming.get('user-agent');
  if (forwardedFor) out['x-forwarded-for'] = forwardedFor;
  if (userAgent) out['user-agent'] = userAgent;
  return out;
}

/**
 * Calls the API as the signed-in person. Server-side only: the access token
 * comes from the httpOnly session cookie. A rejected session goes to sign-in.
 */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) redirect('/login');
  const response = await fetch(`${config.apiUrl}/v1${path}`, {
    method: init.method ?? 'GET',
    headers: {
      accept: 'application/json',
      authorization: `Bearer ${token}`,
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(await clientHeaders()),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  // The cookie looked valid but the API refused it: clear it and sign in again.
  if (response.status === 401) redirect('/session-ended');
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: unknown; issues?: Issue[] } | null;
    const message = typeof body?.message === 'string' ? body.message : messageFor(response.status);
    throw new ApiError(response.status, message, Array.isArray(body?.issues) ? body.issues : []);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** For pages: a missing record becomes the 404 page. */
export async function load<T>(path: string): Promise<T> {
  try {
    return await api<T>(path);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

function messageFor(status: number): string {
  if (status === 403) return 'You do not have permission to do this.';
  if (status === 404) return 'This item no longer exists.';
  if (status === 429) return 'Too many attempts. Wait a few minutes and try again.';
  return 'Something went wrong. Try again.';
}

/** The signed-in person, fetched once per request. */
export const getMe = cache((): Promise<CurrentUser> => api<CurrentUser>('/auth/me'));

export function can(user: Pick<CurrentUser, 'permissions'>, permission: string): boolean {
  return user.permissions.includes('*') || user.permissions.includes(permission);
}

/** For the menu badge. A failure here must not break every page, so it counts as nothing waiting. */
export const getRequestCount = cache(async (): Promise<number> => {
  try {
    return (await api<{ waiting: number }>('/admin/requests/count')).waiting;
  } catch (error) {
    unstable_rethrow(error);
    return 0;
  }
});

/** Dropdown and checkbox choices for the listing pages, fetched once per request. */
export const getOptions = cache((): Promise<AdminOptions> => api<AdminOptions>('/admin/options'));

/** One listing, fetched once per request (the page and its title share it). */
export const getListing = cache((id: number): Promise<AdminInstitutionDetail> => load<AdminInstitutionDetail>(`/admin/institutions/${id}`));
