/**
 * What may be uploaded, where each file lives and which sizes are made.
 * Pure functions, shared by the admin API and the media worker.
 *
 * Layout:
 *   uploads bucket (private)  <institution publicId>/<media id>.<ext>   the file as uploaded
 *   media bucket (public)     img/<media id>.<width>.<avif|webp>         resized photos and video posters
 *                             vid/<media id>.<mp4|webm>                  playable video
 */

export type UploadKind = 'LOGO' | 'COVER' | 'GALLERY' | 'VIDEO';

export const IMAGE_TYPES: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

export const VIDEO_TYPES: Readonly<Record<string, string>> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
/** Larger than a 48-megapixel phone photo, small enough to refuse decompression bombs. */
export const MAX_IMAGE_PIXELS = 80_000_000;

/** Logo and cover are replaced by a new upload; photos and videos add up to a limit. */
export const MAX_PER_LISTING: Readonly<Record<UploadKind, number>> = { LOGO: 1, COVER: 1, GALLERY: 30, VIDEO: 5 };

/** Rendition widths. Cards show covers at 128 CSS px, so the ladder starts small. */
const PHOTO_WIDTHS = [256, 384, 640, 960, 1280, 1920];
const LOGO_WIDTHS = [96, 160, 240, 480];
export const IMAGE_FORMATS = ['avif', 'webp'] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];

export const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';

/** Stored in InstitutionMedia.variants once the worker has made the public files. */
export interface MediaVariants {
  /** Prefix of the image renditions: `<imageBase>.<width>.<format>`. Null for a video without a poster. */
  imageBase: string | null;
  widths: number[];
  formats: ImageFormat[];
  /** Public key of the playable video file. */
  video: string | null;
}

export type UploadCheck =
  | { ok: true; extension: string; maxBytes: number }
  | { ok: false; message: string };

/** Checks a requested upload before a signed URL is handed out. */
export function checkUpload(kind: UploadKind, contentType: string, size: number): UploadCheck {
  const isVideo = kind === 'VIDEO';
  const extension = (isVideo ? VIDEO_TYPES : IMAGE_TYPES)[contentType.toLowerCase()];
  if (!extension) {
    if (!isVideo && /hei[cf]/i.test(contentType)) {
      return { ok: false, message: 'HEIC photos are not supported yet. Save the photo as JPEG and upload it again.' };
    }
    return {
      ok: false,
      message: isVideo ? 'Upload the video as MP4 (H.264) or WebM.' : 'Upload a JPEG, PNG, WebP or AVIF image.',
    };
  }
  const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (!Number.isInteger(size) || size <= 0) return { ok: false, message: 'The file is empty.' };
  if (size > maxBytes) {
    return { ok: false, message: `The file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB.` };
  }
  return { ok: true, extension, maxBytes };
}

export function originalKey(institutionPublicId: string, mediaId: string, extension: string): string {
  return `${institutionPublicId}/${mediaId}.${extension}`;
}

/** The media id is the file name of the original, without its extension. */
export function mediaIdOf(storageKey: string): string {
  const file = storageKey.slice(storageKey.lastIndexOf('/') + 1);
  const dot = file.lastIndexOf('.');
  return dot > 0 ? file.slice(0, dot) : file;
}

export function imageBaseFor(mediaId: string): string {
  return `img/${mediaId}`;
}

export function videoKeyFor(mediaId: string, extension: string): string {
  return `vid/${mediaId}.${extension}`;
}

/** Widths to make for an image `sourceWidth` pixels wide. Never upscales. */
export function renditionWidths(kind: UploadKind, sourceWidth: number): number[] {
  const ladder = kind === 'LOGO' ? LOGO_WIDTHS : PHOTO_WIDTHS;
  const widths = ladder.filter((w) => w <= sourceWidth);
  return widths.length ? widths : [Math.max(1, Math.round(sourceWidth))];
}

/** Every public key the worker wrote for one media item. */
export function publicKeysOf(variants: MediaVariants | null): string[] {
  if (!variants) return [];
  const keys: string[] = [];
  if (variants.imageBase) {
    for (const width of variants.widths) {
      for (const format of variants.formats) keys.push(`${variants.imageBase}.${width}.${format}`);
    }
  }
  if (variants.video) keys.push(variants.video);
  return keys;
}

/** Reads the variants column defensively; older or failed rows may hold anything. */
export function parseVariants(value: unknown): MediaVariants | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Partial<MediaVariants>;
  return {
    imageBase: typeof v.imageBase === 'string' ? v.imageBase : null,
    widths: Array.isArray(v.widths) ? v.widths.filter((w): w is number => typeof w === 'number') : [],
    formats: Array.isArray(v.formats)
      ? v.formats.filter((f): f is ImageFormat => (IMAGE_FORMATS as readonly string[]).includes(f))
      : [],
    video: typeof v.video === 'string' ? v.video : null,
  };
}

/** Width and height after applying the EXIF orientation (5 to 8 mean rotated by 90°). */
export function orientedSize(width: number, height: number, orientation?: number): { width: number; height: number } {
  return orientation && orientation >= 5 ? { width: height, height: width } : { width, height };
}

/** Recognises MP4 and WebM from their first bytes, whatever the file claims to be. */
export function sniffVideo(head: Uint8Array): 'mp4' | 'webm' | null {
  if (head.length >= 12 && String.fromCharCode(...head.subarray(4, 8)) === 'ftyp') return 'mp4';
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return 'webm';
  return null;
}

export function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')}`;
}
