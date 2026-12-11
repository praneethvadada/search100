import { revalidateTag } from 'next/cache';
import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Called by the API worker after a listing or the taxonomy changes:
 *   POST /api/revalidate/  Authorization: Bearer <REVALIDATE_SECRET>  {"tags": ["x:/hyderabad/", …]}
 * The next request for each affected page is rendered fresh. Keep this path
 * private at the proxy; the secret is the second lock.
 */
const SECRET = process.env.REVALIDATE_SECRET ?? '';
const MAX_TAGS = 500;
const MAX_TAG_LENGTH = 256;

const digest = (value: string) => createHash('sha256').update(value).digest();

function authorized(request: Request): boolean {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  // Comparing fixed-length digests keeps the check constant-time whatever the input.
  return token.length > 0 && timingSafeEqual(digest(token), digest(SECRET));
}

export async function POST(request: Request) {
  if (!SECRET || (process.env.NODE_ENV === 'production' && SECRET.includes('dev-only'))) {
    return Response.json({ error: 'Revalidation is not configured' }, { status: 503 });
  }
  if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  let tags: unknown;
  try {
    tags = ((await request.json()) as { tags?: unknown })?.tags;
  } catch {
    return Response.json({ error: 'Body must be JSON' }, { status: 400 });
  }
  if (
    !Array.isArray(tags) ||
    tags.length === 0 ||
    tags.length > MAX_TAGS ||
    !tags.every((tag) => typeof tag === 'string' && tag.length > 0 && tag.length <= MAX_TAG_LENGTH)
  ) {
    return Response.json({ error: `Send {"tags": [...]} with 1 to ${MAX_TAGS} tags` }, { status: 400 });
  }

  const unique = [...new Set(tags as string[])];
  // expire: 0 means nobody is served the old page again; the next visit renders it fresh.
  for (const tag of unique) revalidateTag(tag, { expire: 0 });
  return Response.json({ revalidated: unique.length });
}
