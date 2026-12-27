export const site = {
  name: process.env.NEXT_PUBLIC_SITE_NAME ?? 'Hyderabadedu.in',
  url: (process.env.SITE_URL ?? 'http://localhost:3100').replace(/\/$/, ''),
  mediaUrl: (process.env.NEXT_PUBLIC_MEDIA_CDN_URL ?? 'https://media.example.com').replace(/\/$/, ''),
  defaultCity: process.env.NEXT_PUBLIC_DEFAULT_CITY ?? 'hyderabad',
  defaultCityName: 'Hyderabad',
  ownerUrl: (process.env.NEXT_PUBLIC_OWNER_URL ?? '').replace(/\/$/, ''),
};

export const absoluteUrl = (path: string) => `${site.url}${path}`;
