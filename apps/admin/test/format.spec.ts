import { describe, expect, it } from 'vitest';
import { describeActivity, formatBytes, formatDuration, formatPhone, timeAgo } from '../lib/format';
import { contentTypeOf } from '../lib/upload';

describe('format', () => {
  it('formats sizes and durations', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(31_457_280)).toBe('30 MB');
    expect(formatDuration(95)).toBe('1:35');
  });

  it('says how long ago', () => {
    const now = Date.parse('2026-12-11T10:00:00Z');
    expect(timeAgo('2026-12-11T09:59:30Z', now)).toBe('just now');
    expect(timeAgo('2026-12-11T09:55:00Z', now)).toBe('5 min ago');
    expect(timeAgo('2026-12-10T10:00:00Z', now)).toBe('1 day ago');
  });

  it('describes history entries in words', () => {
    expect(describeActivity({ action: 'institution.update', changes: { changes: { phone: '1', feeMin: 1, feeMax: 2 } } })).toBe('edited phone and fees');
    expect(describeActivity({ action: 'media.upload', changes: { kind: 'COVER' } })).toBe('uploaded a cover photo');
    expect(describeActivity({ action: 'something.new', changes: null })).toBe('something new');
  });
});

describe('contentTypeOf', () => {
  it('trusts the browser, then the extension', () => {
    expect(contentTypeOf({ name: 'a.jpg', type: 'image/jpeg' })).toBe('image/jpeg');
    expect(contentTypeOf({ name: 'Campus Tour.MP4', type: '' })).toBe('video/mp4');
    expect(contentTypeOf({ name: 'IMG_0001.HEIC', type: '' })).toBe('image/heic');
    expect(contentTypeOf({ name: 'notes', type: '' })).toBe('application/octet-stream');
  });
});

describe('formatPhone', () => {
  it('groups Indian numbers the way people say them', () => {
    expect(formatPhone('+914000000101')).toBe('+91 40 0000 0101');
    expect(formatPhone('+919876543210')).toBe('+91 98765 43210');
    expect(formatPhone('+442071234567')).toBe('+442071234567');
  });
});
