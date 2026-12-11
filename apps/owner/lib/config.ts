/** Server-side settings, read at runtime so one build works in every environment. */

const trim = (url: string) => url.replace(/\/$/, '');

export const config = {
  apiUrl: trim(process.env.API_URL ?? 'http://127.0.0.1:4100'),
  ownerOrigin: trim(process.env.OWNER_ORIGIN ?? 'http://localhost:3300'),
  publicSiteUrl: trim(process.env.PUBLIC_SITE_URL ?? 'http://localhost:3100'),
  mediaCdnUrl: trim(process.env.MEDIA_CDN_URL ?? 'https://media.example.com'),
  uploadOrigin: trim(process.env.S3_UPLOAD_ORIGIN ?? 'https://s3.amazonaws.com'),
  /** Where owners write for help, such as changing a listing's name. Optional. */
  supportEmail: process.env.SUPPORT_EMAIL?.trim() || null,
};

/** Over https the session cookies are Secure and use the __Host- prefix. */
export const secureCookies = config.ownerOrigin.startsWith('https://');

export function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}
