export interface RankInput {
  verificationStatus: string;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  shortDescription: string | null;
  description: string | null;
  feeMin: number | null;
  feeMax: number | null;
  admissionsOpen: boolean;
  lastCheckedAt: Date | null;
  media: { kind: string }[];
  facilities: unknown[];
  courses: unknown[];
}

const HALF_YEAR_MS = 182 * 24 * 3600 * 1000;

/**
 * Default ordering on listing pages: verified, complete and recently checked
 * listings first. Paid placement is separate and always labelled "Sponsored".
 */
export function computeRankScore(input: RankInput, now = new Date()): number {
  let score = 0;
  if (input.verificationStatus === 'VERIFIED') score += 30;
  if (input.phone) score += 10;
  if (input.whatsapp) score += 5;
  if (input.website) score += 5;
  if ((input.description?.length ?? 0) >= 200) score += 10;
  else if (input.shortDescription) score += 5;
  if (input.feeMin !== null || input.feeMax !== null) score += 10;
  if (input.media.some((m) => m.kind === 'COVER' || m.kind === 'LOGO')) score += 10;
  if (input.media.filter((m) => m.kind === 'GALLERY').length >= 3) score += 5;
  if (input.facilities.length >= 3) score += 5;
  if (input.courses.length > 0) score += 5;
  if (input.lastCheckedAt && now.getTime() - input.lastCheckedAt.getTime() < HALF_YEAR_MS) {
    score += 10;
  }
  return score;
}
