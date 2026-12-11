import type { Fees, FeePeriod } from '@search100/contracts';

const rupeeFormat = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const PERIOD: Record<FeePeriod, string> = {
  YEAR: 'a year',
  TERM: 'a term',
  MONTH: 'a month',
  COURSE: 'for the course',
};

/** ₹45,000 or ₹1.25 lakh */
export function rupees(amount: number): string {
  if (amount >= 100_000) {
    const lakh = Math.round((amount / 100_000) * 100) / 100;
    return `₹${lakh.toLocaleString('en-IN')} lakh`;
  }
  return rupeeFormat.format(amount);
}

/** "₹80,000 to ₹1.25 lakh a year" */
export function feeRange(fees: Fees): string {
  const low = fees.min ?? fees.max;
  const high = fees.max ?? fees.min;
  if (low === null || high === null) return '';
  const range = low === high ? rupees(low) : `${rupees(low)} to ${rupees(high)}`;
  return `${range} ${PERIOD[fees.period]}`;
}

/** "From ₹80,000 a year" */
export function feeFrom(fees: Fees): string {
  const low = fees.min ?? fees.max;
  return low === null ? '' : `From ${rupees(low)} ${PERIOD[fees.period]}`;
}

/** +914000000101 -> +91 40 0000 0101; +919876543210 -> +91 98765 43210 */
export function formatPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    const local = digits.slice(2);
    if (local.startsWith('40')) return `+91 40 ${local.slice(2, 6)} ${local.slice(6)}`;
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return e164;
}

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

/**
 * Counts are shown rounded down, never exact: 6 stays 6, 22 → "20+", 222 → "200+",
 * 1,234 → "1,000+". A round number stays as it is (20 → "20").
 */
export function roundCount(count: number): string {
  const whole = Math.max(0, Math.trunc(count));
  if (whole < 10) return String(whole);
  const step = 10 ** (String(whole).length - 1);
  const floor = Math.floor(whole / step) * step;
  return floor === whole ? whole.toLocaleString('en-IN') : `${floor.toLocaleString('en-IN')}+`;
}

/** "20+ schools": the count rounded as in roundCount. */
export function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${roundCount(count)} ${count === 1 ? singular : plural}`;
}

/** "Schools" -> "schools", but "MBA colleges" and "IB schools" keep their capitals. */
/** 95 → "1:35", 3725 → "1:02:05". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = String(s % 60).padStart(2, '0');
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
}

export function lowerFirst(text: string): string {
  const first = text.split(' ')[0];
  return first.length > 1 && first === first.toUpperCase()
    ? text
    : text.charAt(0).toLowerCase() + text.slice(1);
}

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

/** Opening hours arrive as { "Monday to Friday": "…", "Saturday": "…" } in no fixed order. */
export function sortOpeningHours(hours: Record<string, string>): [string, string][] {
  const rank = (label: string) => {
    const lower = label.toLowerCase();
    const index = DAYS.findIndex((day) => lower.includes(day));
    return index === -1 ? DAYS.length : index;
  };
  return Object.entries(hours).sort(([a], [b]) => rank(a) - rank(b));
}
