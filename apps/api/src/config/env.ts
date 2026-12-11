import { z } from 'zod';

const flag = z
  .enum(['true', 'false', '1', '0', ''])
  .transform((v) => v === 'true' || v === '1');
const optional = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().positive().default(4100),
  DATABASE_URL: z.string().startsWith('mysql://'),
  REDIS_URL: z.string().startsWith('redis').default('redis://127.0.0.1:6379'),
  QUEUE_REDIS_URL: optional,
  RUN_WORKER: flag.default('true'),
  PUBLIC_SITE_URL: z.string().url(),
  WEB_REVALIDATE_URL: optional,
  REVALIDATE_SECRET: z.string().min(16),
  JWT_ACCESS_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  // Photos and videos: originals in a private bucket, resized copies in a public one behind the CDN.
  S3_REGION: z.string().min(1).default('ap-south-2'),
  /** Only for S3-compatible servers such as the SeaweedFS in docker-compose.yml. Empty for Amazon S3. */
  S3_ENDPOINT: optional,
  S3_FORCE_PATH_STYLE: flag.default('false'),
  /** Leave both empty to use the default AWS credential chain (instance role, ~/.aws). */
  S3_ACCESS_KEY_ID: optional,
  S3_SECRET_ACCESS_KEY: optional,
  S3_UPLOADS_BUCKET: z.string().min(3),
  S3_MEDIA_BUCKET: z.string().min(3),
  /** Public base URL of the media bucket, e.g. https://media.example.com */
  MEDIA_CDN_URL: z.string().url().transform((v) => v.replace(/\/$/, '')),
  /** Origin of the admin panel, allowed to upload to the uploads bucket from the browser. */
  ADMIN_ORIGIN: z.string().url().default('http://localhost:3200'),
  /** The owner site: browsers upload photos from it straight to the uploads bucket too. */
  OWNER_ORIGIN: z.string().url().default('http://localhost:3300'),
  /** Files of removed photos stay this long, so pages cached before the change still show them. */
  MEDIA_PURGE_DELAY_SECONDS: z.coerce.number().int().min(0).default(600),
  MEDIA_CONCURRENCY: z.coerce.number().int().min(1).max(8).default(2),
  /** ffmpeg makes video posters. Without it, videos are published without a poster. */
  FFMPEG_PATH: z.string().default('ffmpeg'),
  FFPROBE_PATH: z.string().default('ffprobe'),
  CDN_PURGE_PROVIDER: z.enum(['none', 'cloudflare']).default('none'),
  CLOUDFLARE_ZONE_ID: optional,
  CLOUDFLARE_API_TOKEN: optional,
  MIN_LISTINGS_FOR_INDEX: z.coerce.number().int().min(0).default(3),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Validated settings. Fails fast with a readable message when something is missing. */
export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid API settings:\n${lines.join('\n')}`);
  }
  const value = parsed.data;
  if (value.NODE_ENV === 'production') {
    for (const key of ['REVALIDATE_SECRET', 'JWT_ACCESS_SECRET', 'S3_SECRET_ACCESS_KEY'] as const) {
      if (value[key]?.includes('dev-only')) {
        throw new Error(`${key} still has the development value. Set a long random secret.`);
      }
    }
  }
  cached = value;
  return value;
}

/** Sample listings are only ever shown outside production. */
export function includeSampleListings(): boolean {
  return env().NODE_ENV !== 'production';
}
