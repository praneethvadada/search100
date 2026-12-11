import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { dominantColor, inspectImage, makeRenditions, UnusableFileError } from '../src/media/image-renditions';
import {
  checkUpload,
  mediaIdOf,
  orientedSize,
  originalKey,
  parseVariants,
  publicKeysOf,
  renditionWidths,
  sniffVideo,
  toHex,
} from '../src/media/media-rules';

describe('checkUpload', () => {
  it('accepts photos and videos of the right type and size', () => {
    expect(checkUpload('COVER', 'image/jpeg', 5_000_000)).toEqual({ ok: true, extension: 'jpg', maxBytes: 25 * 1024 * 1024 });
    expect(checkUpload('VIDEO', 'video/mp4', 150 * 1024 * 1024)).toMatchObject({ ok: true, extension: 'mp4' });
    expect(checkUpload('LOGO', 'IMAGE/PNG', 1000)).toMatchObject({ ok: true, extension: 'png' });
  });

  it('explains what is wrong', () => {
    expect(checkUpload('GALLERY', 'image/heic', 1000)).toMatchObject({ ok: false, message: expect.stringContaining('HEIC') });
    expect(checkUpload('GALLERY', 'image/gif', 1000)).toMatchObject({ ok: false, message: expect.stringContaining('JPEG, PNG') });
    expect(checkUpload('VIDEO', 'video/quicktime', 1000)).toMatchObject({ ok: false, message: expect.stringContaining('MP4') });
    expect(checkUpload('VIDEO', 'image/jpeg', 1000)).toMatchObject({ ok: false });
    expect(checkUpload('COVER', 'image/jpeg', 26 * 1024 * 1024)).toMatchObject({ ok: false, message: 'The file is larger than 25 MB.' });
    expect(checkUpload('COVER', 'image/jpeg', 0)).toMatchObject({ ok: false, message: 'The file is empty.' });
  });
});

describe('keys and renditions', () => {
  it('keeps originals under the listing and names renditions by media id', () => {
    const key = originalKey('01JINSTITUTION', '01jmedia', 'jpg');
    expect(key).toBe('01JINSTITUTION/01jmedia.jpg');
    expect(mediaIdOf(key)).toBe('01jmedia');
  });

  it('never upscales and always makes at least one size', () => {
    expect(renditionWidths('GALLERY', 6000)).toEqual([256, 384, 640, 960, 1280, 1920]);
    expect(renditionWidths('COVER', 1000)).toEqual([256, 384, 640, 960]);
    expect(renditionWidths('LOGO', 300)).toEqual([96, 160, 240]);
    expect(renditionWidths('GALLERY', 200)).toEqual([200]);
  });

  it('lists every public file of an item', () => {
    expect(publicKeysOf({ imageBase: 'img/a', widths: [256, 640], formats: ['avif', 'webp'], video: 'vid/a.mp4' })).toEqual([
      'img/a.256.avif',
      'img/a.256.webp',
      'img/a.640.avif',
      'img/a.640.webp',
      'vid/a.mp4',
    ]);
    expect(publicKeysOf(null)).toEqual([]);
  });

  it('reads the variants column defensively', () => {
    expect(parseVariants([{ width: 640 }])).toBeNull();
    expect(parseVariants({ imageBase: 'img/a', widths: [640, 'x'], formats: ['avif', 'gif'] })).toEqual({
      imageBase: 'img/a',
      widths: [640],
      formats: ['avif'],
      video: null,
    });
  });

  it('swaps width and height for rotated photos', () => {
    expect(orientedSize(4000, 3000, 6)).toEqual({ width: 3000, height: 4000 });
    expect(orientedSize(4000, 3000, 1)).toEqual({ width: 4000, height: 3000 });
  });

  it('recognises video files by their first bytes', () => {
    expect(sniffVideo(Buffer.from([0, 0, 0, 0x20, ...Buffer.from('ftypisom'), 0, 0, 0, 0]))).toBe('mp4');
    expect(sniffVideo(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01]))).toBe('webm');
    expect(sniffVideo(Buffer.from('<html><body>'))).toBeNull();
  });

  it('formats colours as hex', () => {
    expect(toHex(11, 93, 75)).toBe('#0b5d4b');
    expect(toHex(300, -5, 127.6)).toBe('#ff0080');
  });
});

describe('image processing', () => {
  const photo = (width: number, height: number, options: { orientation?: number } = {}) =>
    sharp({ create: { width, height, channels: 3, background: '#2f6f5e' } })
      .jpeg()
      .withMetadata(options.orientation ? { orientation: options.orientation } : {})
      .toBuffer();

  it('measures photos the right way up', async () => {
    expect(await inspectImage(await photo(800, 600))).toEqual({ width: 800, height: 600 });
    expect(await inspectImage(await photo(800, 600, { orientation: 6 }))).toEqual({ width: 600, height: 800 });
  });

  it('refuses files that are not still images', async () => {
    await expect(inspectImage(Buffer.from('not an image'))).rejects.toBeInstanceOf(UnusableFileError);
    const gif = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } }).gif().toBuffer();
    await expect(inspectImage(gif)).rejects.toThrow('Upload a JPEG, PNG, WebP or AVIF image.');
  });

  it('makes AVIF and WebP at each width, upright and without metadata', async () => {
    const made: { width: number; format: string; size: { width?: number; height?: number }; exif: boolean }[] = [];
    const widths = await makeRenditions(await photo(1000, 500, { orientation: 6 }), 'GALLERY', 500, async (r) => {
      const meta = await sharp(r.body).metadata();
      made.push({ width: r.width, format: r.format, size: { width: meta.width, height: meta.height }, exif: !!meta.exif });
    });
    expect(widths).toEqual([256, 384]);
    expect(made).toHaveLength(4);
    // The source is 1000x500 turned on its side, so 256 wide means 512 tall.
    expect(made.find((m) => m.width === 256 && m.format === 'webp')?.size).toEqual({ width: 256, height: 512 });
    expect(made.every((m) => !m.exif)).toBe(true);
  });

  it('finds the dominant colour', async () => {
    expect(await dominantColor(await photo(64, 64))).toMatch(/^#[0-9a-f]{6}$/);
  });
});
