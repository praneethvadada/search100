import type { AdminActivity, PublicationStatus, VerificationStatus } from '@search100/contracts';

const TIME_ZONE = 'Asia/Kolkata';

const dateTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: TIME_ZONE,
});
const dateOnly = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE });

/** "11 Dec 2026, 3:04 pm" in India time. */
export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

export function formatDate(iso: string): string {
  return dateOnly.format(new Date(iso));
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", then the date. */
export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 14) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(iso);
}

/** 1536 → "1.5 KB", 31_457_280 → "30 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 ? Math.round(value) : Math.round(value * 10) / 10} ${units[unit]}`;
}

/** 95 → "1:35". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = String(s % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

export function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString('en-IN')} ${count === 1 ? singular : plural}`;
}

export const PUBLICATION_LABEL: Record<PublicationStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  UNPUBLISHED: 'Unpublished',
  SUSPENDED: 'Suspended',
  ARCHIVED: 'Archived',
};

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  UNVERIFIED: 'Not verified',
  PENDING: 'Check pending',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
};

const MEDIA_WORD: Record<string, string> = { LOGO: 'logo', COVER: 'cover photo', GALLERY: 'photo', VIDEO: 'video' };

/** One line for the activity feed, e.g. "published the listing" or "uploaded a cover photo". */
export function describeActivity(entry: Pick<AdminActivity, 'action' | 'changes'>): string {
  const changes = (entry.changes ?? {}) as Record<string, unknown>;
  const media = MEDIA_WORD[String(changes.kind ?? '')] ?? 'file';
  switch (entry.action) {
    case 'institution.create':
      return 'created the listing';
    case 'institution.submit':
      return 'sent in the listing from the owner panel';
    case 'institution.owner_update': {
      const fields = Object.keys((changes.changes ?? {}) as object);
      return fields.length ? `edited ${describeFields(fields)} (owner)` : 'edited the listing (owner)';
    }
    case 'owner.claim':
      return 'asked to manage the listing';
    case 'owner.claim_approved':
      return 'approved an owner for the listing';
    case 'owner.claim_rejected':
      return 'turned down an ownership request';
    case 'owner.access_removed':
      return "removed an owner's access";
    case 'institution.update': {
      const fields = Object.keys((changes.changes ?? {}) as object);
      return fields.length ? `edited ${describeFields(fields)}` : 'edited the listing';
    }
    case 'institution.publish':
      return 'published the listing';
    case 'institution.unpublish':
      return 'took the listing off the site';
    case 'institution.verify':
      return 'marked the listing verified';
    case 'institution.unverify':
      return 'removed the verified mark';
    case 'institution.archive':
      return 'archived the listing';
    case 'media.upload':
      return `uploaded a ${media}`;
    case 'media.update':
      return 'edited a photo description';
    case 'media.delete':
      return `removed a ${media}`;
    case 'media.reorder':
      return changes.kind === 'VIDEO' ? 'reordered the videos' : 'reordered the photos';
    default:
      return entry.action.replace(/[._]/g, ' ');
  }
}

const FIELD_WORDS: Record<string, string> = {
  name: 'name',
  slug: 'web address',
  shortDescription: 'summary',
  description: 'description',
  phone: 'phone',
  whatsapp: 'WhatsApp',
  email: 'email',
  website: 'website',
  feeMin: 'fees',
  feeMax: 'fees',
  feePeriod: 'fees',
  addressLine: 'address',
  areaId: 'area',
  localityId: 'locality',
  pinCode: 'PIN code',
  latitude: 'map pin',
  longitude: 'map pin',
  boardIds: 'boards',
  facilityIds: 'facilities',
  attributes: 'category details',
  courses: 'courses',
  openingHours: 'opening hours',
  socialLinks: 'social links',
  admissionsOpen: 'admissions',
  admissionsCloseOn: 'admissions',
  primaryCategoryId: 'category',
  categoryIds: 'categories',
};

function describeFields(fields: string[]): string {
  const words = [...new Set(fields.map((f) => FIELD_WORDS[f] ?? f))];
  if (words.length > 3) return `${words.slice(0, 3).join(', ')} and ${words.length - 3} more`;
  if (words.length === 1) return words[0]!;
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

/** "+914012345678" → "+91 40 1234 5678"; "+919876543210" → "+91 98765 43210". Other numbers as stored. */
export function formatPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    const local = digits.slice(2);
    if (local.startsWith('40')) return `+91 40 ${local.slice(2, 6)} ${local.slice(6)}`;
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return e164;
}
