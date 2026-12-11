import sharp, { type Metadata, type Sharp } from 'sharp';
import {
  IMAGE_FORMATS,
  MAX_IMAGE_PIXELS,
  orientedSize,
  renditionWidths,
  toHex,
  type ImageFormat,
  type UploadKind,
} from './media-rules';

/** A file that can never be processed. Not retried; the editor sees `message`. */
export class UnusableFileError extends Error {}

export interface ImageInfo {
  width: number;
  height: number;
}

export interface Rendition {
  width: number;
  format: ImageFormat;
  body: Buffer;
}

const ENCODE: Record<ImageFormat, (image: Sharp) => Sharp> = {
  // Effort 4 keeps a 1920-pixel AVIF to about a second on one core.
  avif: (image) => image.avif({ quality: 52, effort: 4 }),
  webp: (image) => image.webp({ quality: 78, effort: 4 }),
};

/** Reads size and type, refusing anything that is not a still JPEG, PNG, WebP or AVIF. */
export async function inspectImage(input: Buffer): Promise<ImageInfo> {
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_IMAGE_PIXELS }).metadata();
  } catch (error) {
    const reason = String((error as Error).message);
    throw new UnusableFileError(
      /pixel limit/i.test(reason)
        ? 'This image has too many pixels. Resize it below 80 megapixels and upload it again.'
        : 'This file is not a supported image.',
    );
  }
  const isAvif = meta.format === 'heif' && meta.compression === 'av1';
  if (!['jpeg', 'png', 'webp'].includes(meta.format ?? '') && !isAvif) {
    throw new UnusableFileError(
      meta.format === 'heif'
        ? 'HEIC photos are not supported yet. Save the photo as JPEG and upload it again.'
        : 'Upload a JPEG, PNG, WebP or AVIF image.',
    );
  }
  if ((meta.pages ?? 1) > 1) throw new UnusableFileError('Animated images are not supported.');
  if (!meta.width || !meta.height) throw new UnusableFileError('This file is not a supported image.');
  return orientedSize(meta.width, meta.height, meta.orientation);
}

/**
 * Makes every rendition for one image: each width in AVIF and WebP, turned
 * upright, converted to sRGB and stripped of metadata such as GPS location.
 */
export async function makeRenditions(
  input: Buffer,
  kind: UploadKind,
  sourceWidth: number,
  onRendition: (rendition: Rendition) => Promise<void>,
): Promise<number[]> {
  const widths = renditionWidths(kind, sourceWidth);
  const source = sharp(input, { limitInputPixels: MAX_IMAGE_PIXELS }).autoOrient();
  for (const width of widths) {
    const resized = source.clone().resize({ width, withoutEnlargement: true });
    const bodies: Buffer[] = await Promise.all(IMAGE_FORMATS.map((format) => ENCODE[format](resized.clone()).toBuffer()));
    await Promise.all(bodies.map((body, i) => onRendition({ width, format: IMAGE_FORMATS[i], body })));
  }
  return widths;
}

/** The colour shown while an image loads. Transparent areas count as white. */
export async function dominantColor(input: Buffer): Promise<string> {
  const { dominant } = await sharp(input, { limitInputPixels: MAX_IMAGE_PIXELS })
    .autoOrient()
    .resize(64, 64, { fit: 'inside' })
    .flatten({ background: '#ffffff' })
    .stats();
  return toHex(dominant.r, dominant.g, dominant.b);
}
