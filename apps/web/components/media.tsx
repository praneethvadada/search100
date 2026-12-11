import type { MediaImage, MediaVideo } from '@search100/contracts';
import { formatDuration } from '@/lib/format';
import { site } from '@/lib/site';

/**
 * Responsive image from the S3 media CDN. The media worker stores each upload
 * as fixed-width AVIF and WebP renditions (img/<id>.640.avif, img/<id>.640.webp, …),
 * so the browser picks the smallest file that fits, and the reserved width and
 * height keep the layout from shifting.
 */
export function Picture({
  image,
  sizes,
  className,
  priority = false,
}: {
  image: MediaImage;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  const base = `${site.mediaUrl}/${image.key}`;
  const widths = image.widths.length ? image.widths : [image.width];
  const srcSet = (format: string) => widths.map((w) => `${base}.${w}.${format} ${w}w`).join(', ');
  const fallback = widths[Math.min(1, widths.length - 1)];
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet('avif')} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet('webp')} sizes={sizes} />
      <img
        src={`${base}.${fallback}.webp`}
        width={image.width}
        height={image.height}
        alt={image.alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        className={className}
        style={image.color ? { backgroundColor: image.color } : undefined}
      />
    </picture>
  );
}

/**
 * A video served as uploaded. Nothing is downloaded until the visitor presses
 * play (preload="none"); until then only the poster image loads.
 */
export function VideoPlayer({ video }: { video: MediaVideo }) {
  const poster = video.poster;
  const posterWidth = poster ? ([...poster.widths].reverse().find((w) => w <= 960) ?? poster.widths[0]) : null;
  return (
    <figure>
      <video
        controls
        preload="none"
        playsInline
        poster={poster && posterWidth ? `${site.mediaUrl}/${poster.key}.${posterWidth}.webp` : undefined}
        width={video.width ?? undefined}
        height={video.height ?? undefined}
        aria-label={video.title}
        className="aspect-video h-auto w-full rounded-lg bg-ink object-contain"
        style={poster?.color ? { backgroundColor: poster.color } : undefined}
      >
        <source src={`${site.mediaUrl}/${video.src}`} type={video.type} />
      </video>
      <figcaption className="mt-2 text-body-sm text-ink-muted">
        {video.title}
        {video.durationSec ? ` · ${formatDuration(video.durationSec)}` : ''}
      </figcaption>
    </figure>
  );
}

/** Shown when a listing has no photo yet. */
export function Monogram({ initials, className = '' }: { initials: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`flex items-center justify-center bg-[var(--cat-soft,var(--color-brand-soft))] font-extrabold text-[var(--cat,var(--color-brand))] select-none ${className}`}>
      {initials}
    </div>
  );
}
