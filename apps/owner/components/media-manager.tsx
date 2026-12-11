'use client';

import type { AdminMedia, MediaKind } from '@search100/contracts';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  completeUpload,
  deleteMedia,
  listMedia,
  reorderMedia,
  startUpload,
  updateMediaAlt,
} from '@/lib/actions';
import { formatBytes, formatDuration } from '@/lib/format';
import { contentTypeOf, putFile } from '@/lib/upload';
import { ArrowDownIcon, ArrowUpIcon, TrashIcon, UploadIcon, VideoIcon } from './icons';
import { buttonClass, Notice } from './ui';

interface Section {
  kind: MediaKind;
  title: string;
  hint: string;
  accept: string;
  max: number;
}

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif';
const SECTIONS: Section[] = [
  {
    kind: 'COVER',
    title: 'Cover photo',
    hint: 'A wide photo of the building or campus, shown at the top of the listing. A new one replaces the old.',
    accept: IMAGE_ACCEPT,
    max: 1,
  },
  {
    kind: 'LOGO',
    title: 'Logo',
    hint: 'Square works best. A new one replaces the old.',
    accept: IMAGE_ACCEPT,
    max: 1,
  },
  {
    kind: 'GALLERY',
    title: 'Photos',
    hint: 'Classrooms, labs, grounds. Up to 30, shown in this order.',
    accept: IMAGE_ACCEPT,
    max: 30,
  },
  {
    kind: 'VIDEO',
    title: 'Videos',
    hint: 'MP4 or WebM, up to 200 MB each. Up to 5.',
    accept: 'video/mp4,video/webm',
    max: 5,
  },
];

const PARALLEL_UPLOADS = 3;
const POLL_MS = 1500;
const POLL_FOR_MS = 10 * 60_000;

interface LocalUpload {
  id: number;
  kind: MediaKind;
  fileName: string;
  size: number;
  progress: number;
  phase: 'starting' | 'uploading' | 'finishing' | 'failed';
  message?: string;
  mediaId?: number;
}

let uploadSeed = 0;

/**
 * Photos and videos for one listing. Files go straight from the browser to
 * storage; the worker then makes the web sizes, and this list checks back
 * until they are ready. Everything here saves at once, apart from the form.
 */
export function MediaManager({
  institutionId,
  initial,
  canManage,
}: {
  institutionId: number;
  initial: AdminMedia[];
  canManage: boolean;
}) {
  const [items, setItems] = useState(initial);
  const [uploads, setUploads] = useState<LocalUpload[]>([]);
  const [error, setError] = useState<string | null>(null);

  // A server refresh (after saving the form, say) brings the latest list.
  useEffect(() => setItems(initial), [initial]);

  // Check back while the worker is still making web sizes.
  const processing = items.some((m) => m.status === 'PROCESSING');
  useEffect(() => {
    if (!processing) return;
    let stopped = false;
    const started = Date.now();
    let timer = 0;
    const tick = async () => {
      const result = await listMedia(institutionId);
      if (stopped) return;
      if (result?.ok) setItems(result.data);
      if (Date.now() - started < POLL_FOR_MS) timer = window.setTimeout(tick, POLL_MS);
    };
    timer = window.setTimeout(tick, POLL_MS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [processing, institutionId]);

  const patchUpload = (id: number, patch: Partial<LocalUpload>) =>
    setUploads((list) => list.map((u) => (u.id === id ? { ...u, ...patch } : u)));

  async function uploadOne(kind: MediaKind, file: File) {
    const id = (uploadSeed += 1);
    setUploads((list) => [
      ...list,
      { id, kind, fileName: file.name, size: file.size, progress: 0, phase: 'starting' },
    ]);
    const ticket = await startUpload(institutionId, {
      kind,
      fileName: file.name.slice(-255) || 'upload',
      contentType: contentTypeOf(file),
      size: file.size,
    });
    if (!ticket?.ok)
      return patchUpload(id, {
        phase: 'failed',
        message: ticket?.message ?? 'Could not start the upload.',
      });

    const mediaId = ticket.data.media.id;
    patchUpload(id, { phase: 'uploading', mediaId });
    try {
      await putFile(ticket.data.upload, file, (progress) => patchUpload(id, { progress }));
    } catch {
      void deleteMedia(mediaId);
      return patchUpload(id, {
        phase: 'failed',
        message: 'The upload stopped. Check your connection and try again.',
      });
    }

    patchUpload(id, { phase: 'finishing', progress: 1 });
    const done = await completeUpload(mediaId);
    if (!done?.ok)
      return patchUpload(id, {
        phase: 'failed',
        message: done?.message ?? 'Could not finish the upload.',
      });
    setItems((list) => [...list.filter((m) => m.id !== done.data.id), done.data]);
    setUploads((list) => list.filter((u) => u.id !== id));
  }

  async function uploadFiles(section: Section, files: File[]) {
    setError(null);
    if (!canManage || files.length === 0) return;
    let queue = section.max === 1 ? files.slice(0, 1) : files;
    if (section.max > 1) {
      const used =
        items.filter((m) => m.kind === section.kind && m.status !== 'FAILED').length +
        uploads.filter((u) => u.kind === section.kind && u.phase !== 'failed').length;
      const room = Math.max(0, section.max - used);
      if (queue.length > room) {
        setError(
          room
            ? `${section.title}: up to ${section.max}. Only the first ${room} of these will be uploaded.`
            : `${section.title}: up to ${section.max}. Remove some before adding more.`,
        );
        queue = queue.slice(0, room);
      }
    }
    const pending = [...queue];
    await Promise.all(
      Array.from({ length: Math.min(PARALLEL_UPLOADS, pending.length) }, async () => {
        for (let file = pending.shift(); file; file = pending.shift())
          await uploadOne(section.kind, file);
      }),
    );
  }

  async function move(kind: MediaKind, mediaId: number, delta: -1 | 1) {
    if (kind !== 'GALLERY' && kind !== 'VIDEO') return;
    const ofKind = items.filter((m) => m.kind === kind);
    const from = ofKind.findIndex((m) => m.id === mediaId);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= ofKind.length) return;
    const reordered = [...ofKind];
    [reordered[from], reordered[to]] = [reordered[to]!, reordered[from]!];
    const previous = items;
    setItems([...items.filter((m) => m.kind !== kind), ...reordered]);
    const result = await reorderMedia(
      institutionId,
      kind,
      reordered.map((m) => m.id),
    );
    if (result?.ok) setItems(result.data);
    else {
      setItems(previous);
      setError(result?.message ?? 'Could not save the new order.');
    }
  }

  async function remove(media: AdminMedia) {
    const what = media.kind === 'VIDEO' ? 'video' : media.kind === 'LOGO' ? 'logo' : 'photo';
    const live =
      media.status === 'READY' ? ' It disappears from the site within a few minutes.' : '';
    if (!window.confirm(`Remove this ${what}?${live}`)) return;
    const previous = items;
    setItems(items.filter((m) => m.id !== media.id));
    const result = await deleteMedia(media.id);
    if (!result?.ok) {
      setItems(previous);
      setError(result?.message ?? 'Could not remove it.');
    }
  }

  const activeIds = new Set(uploads.map((u) => u.mediaId).filter(Boolean));

  return (
    <section aria-labelledby="media" className="rounded-lg border border-line bg-bg">
      <div className="border-b border-line px-5 py-4">
        <h2 id="media" className="text-heading-3 text-ink">
          Photos and videos
        </h2>
        <p className="mt-0.5 text-body-sm text-ink-muted">
          JPEG, PNG, WebP or AVIF photos up to 25 MB. They save as soon as they upload; the site
          gets sizes for every screen.
        </p>
      </div>
      {error && (
        <div className="px-5 pt-4">
          <Notice tone="danger">{error}</Notice>
        </div>
      )}
      <div className="divide-y divide-line">
        {SECTIONS.map((section) => (
          <MediaSection
            key={section.kind}
            section={section}
            items={items.filter((m) => m.kind === section.kind && !activeIds.has(m.id))}
            uploads={uploads.filter((u) => u.kind === section.kind)}
            canManage={canManage}
            reorderLocked={uploads.some((u) => u.kind === section.kind && u.phase !== 'failed')}
            onFiles={(files) => void uploadFiles(section, files)}
            onMove={(id, delta) => void move(section.kind, id, delta)}
            onRemove={(media) => void remove(media)}
            onDismiss={(id) => setUploads((list) => list.filter((u) => u.id !== id))}
            onAltSaved={(media) =>
              setItems((list) => list.map((m) => (m.id === media.id ? media : m)))
            }
          />
        ))}
      </div>
    </section>
  );
}

function MediaSection({
  section,
  items,
  uploads,
  canManage,
  reorderLocked,
  onFiles,
  onMove,
  onRemove,
  onDismiss,
  onAltSaved,
}: {
  section: Section;
  items: AdminMedia[];
  uploads: LocalUpload[];
  canManage: boolean;
  reorderLocked: boolean;
  onFiles: (files: File[]) => void;
  onMove: (id: number, delta: -1 | 1) => void;
  onRemove: (media: AdminMedia) => void;
  onDismiss: (id: number) => void;
  onAltSaved: (media: AdminMedia) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const orderable = section.max > 1;
  const wide = section.kind === 'COVER';

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (canManage) onFiles([...event.dataTransfer.files]);
  };

  return (
    <div
      className={`px-5 py-4 transition-colors ${dragging ? 'bg-brand-soft' : ''}`}
      onDragOver={(event) => {
        if (!canManage) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-title text-ink">
            {section.title}
            {section.max > 1 && (
              <span className="ml-2 text-caption text-ink-subtle">
                {items.length} of {section.max}
              </span>
            )}
          </h3>
          <p className="text-caption text-ink-subtle">{section.hint}</p>
        </div>
        {canManage && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept={section.accept}
              multiple={section.max > 1}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => {
                onFiles([...(event.target.files ?? [])]);
                event.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={buttonClass('secondary', 'sm')}
            >
              <UploadIcon width={15} height={15} />
              {section.max === 1 && items.length ? 'Replace' : 'Upload'}
            </button>
          </>
        )}
      </div>

      {uploads.length > 0 && (
        <ul className="mt-3 space-y-2">
          {uploads.map((upload) => (
            <li key={upload.id} className="rounded-md border border-line px-3 py-2">
              <div className="flex items-baseline justify-between gap-3 text-body-sm">
                <span className="min-w-0 truncate text-ink">{upload.fileName}</span>
                <span className="shrink-0 text-caption text-ink-subtle">
                  {upload.phase === 'failed'
                    ? 'Not uploaded'
                    : upload.phase === 'starting'
                      ? 'Starting…'
                      : upload.phase === 'finishing'
                        ? 'Finishing…'
                        : `${Math.round(upload.progress * 100)}% of ${formatBytes(upload.size)}`}
                </span>
              </div>
              {upload.phase === 'failed' ? (
                <div className="mt-1 flex items-baseline justify-between gap-3">
                  <p className="text-caption text-danger">{upload.message}</p>
                  <button
                    type="button"
                    onClick={() => onDismiss(upload.id)}
                    className="shrink-0 text-caption text-ink-muted underline"
                  >
                    Dismiss
                  </button>
                </div>
              ) : (
                <div
                  role="progressbar"
                  aria-label={`Uploading ${upload.fileName}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(upload.progress * 100)}
                  className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-brand transition-[width]"
                    style={{ width: `${Math.max(3, upload.progress * 100)}%` }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {items.length === 0 && uploads.length === 0 ? (
        <p className="mt-3 rounded-md border border-dashed border-line px-4 py-5 text-center text-body-sm text-ink-subtle">
          {canManage ? 'None yet. Upload, or drop files here.' : 'None yet.'}
        </p>
      ) : (
        items.length > 0 && (
          <ul
            className={`mt-3 grid gap-3 ${wide ? 'sm:grid-cols-2' : section.kind === 'LOGO' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'}`}
          >
            {items.map((media, index) => (
              <MediaTile
                key={media.id}
                media={media}
                canManage={canManage}
                onRemove={() => onRemove(media)}
                onAltSaved={onAltSaved}
                move={
                  orderable && canManage
                    ? {
                        up: index > 0 && !reorderLocked ? () => onMove(media.id, -1) : null,
                        down:
                          index < items.length - 1 && !reorderLocked
                            ? () => onMove(media.id, 1)
                            : null,
                        position: index + 1,
                      }
                    : null
                }
              />
            ))}
          </ul>
        )
      )}
    </div>
  );
}

function MediaTile({
  media,
  canManage,
  move,
  onRemove,
  onAltSaved,
}: {
  media: AdminMedia;
  canManage: boolean;
  move: { up: (() => void) | null; down: (() => void) | null; position: number } | null;
  onRemove: () => void;
  onAltSaved: (media: AdminMedia) => void;
}) {
  const isVideo = media.kind === 'VIDEO';
  const aspect =
    media.kind === 'LOGO'
      ? 'aspect-square'
      : media.kind === 'COVER' || isVideo
        ? 'aspect-video'
        : 'aspect-gallery';

  return (
    <li className="flex flex-col overflow-hidden rounded-md border border-line">
      <div className={`relative ${aspect} bg-bg-muted`}>
        {media.status === 'READY' && media.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={media.thumbnailUrl}
            alt={media.alt ?? ''}
            loading="lazy"
            decoding="async"
            className={`absolute inset-0 size-full ${media.kind === 'LOGO' ? 'object-contain p-2' : 'object-cover'}`}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-3 text-center">
            {media.status === 'PROCESSING' ? (
              <>
                <span
                  className="size-5 animate-spin rounded-full border-2 border-line-strong border-t-brand"
                  aria-hidden="true"
                />
                <span className="text-caption text-ink-muted">Making web sizes…</span>
              </>
            ) : media.status === 'FAILED' ? (
              <span className="text-caption text-danger">
                {media.failureReason ?? 'This file could not be used.'}
              </span>
            ) : media.status === 'UPLOADING' ? (
              <span className="text-caption text-ink-muted">
                Upload not finished. Removed automatically after a day.
              </span>
            ) : (
              isVideo && <VideoIcon width={28} height={28} className="text-ink-subtle" />
            )}
          </div>
        )}
        {isVideo && media.status === 'READY' && (
          <span className="absolute right-1.5 bottom-1.5 rounded bg-ink/80 px-1.5 py-0.5 text-caption text-white">
            {media.durationSec ? formatDuration(media.durationSec) : 'Video'}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-2">
        {media.status === 'READY' && (
          <AltText media={media} disabled={!canManage} onSaved={onAltSaved} />
        )}
        <div className="mt-auto flex items-center justify-between gap-2">
          <span
            className="min-w-0 truncate text-caption text-ink-subtle"
            title={media.originalName ?? undefined}
          >
            {media.status === 'READY' && media.width && media.height
              ? `${media.width} × ${media.height}${media.byteSize ? ` · ${formatBytes(media.byteSize)}` : ''}`
              : (media.originalName ?? '')}
          </span>
          {canManage && (
            <div className="flex shrink-0 items-center">
              {move && (
                <>
                  <button
                    type="button"
                    onClick={move.up ?? undefined}
                    disabled={!move.up}
                    className={iconButton}
                    aria-label={`Move earlier (now ${move.position})`}
                  >
                    <ArrowUpIcon width={15} height={15} />
                  </button>
                  <button
                    type="button"
                    onClick={move.down ?? undefined}
                    disabled={!move.down}
                    className={iconButton}
                    aria-label={`Move later (now ${move.position})`}
                  >
                    <ArrowDownIcon width={15} height={15} />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onRemove}
                className={`${iconButton} hover:text-danger`}
                aria-label="Remove"
              >
                <TrashIcon width={15} height={15} />
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

const iconButton =
  'inline-flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-bg-muted hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent';

function AltText({
  media,
  disabled,
  onSaved,
}: {
  media: AdminMedia;
  disabled: boolean;
  onSaved: (media: AdminMedia) => void;
}) {
  const [value, setValue] = useState(media.alt ?? '');
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  useEffect(() => setValue(media.alt ?? ''), [media.alt]);

  async function save() {
    if (value.trim() === (media.alt ?? '')) return;
    setState('saving');
    const result = await updateMediaAlt(media.id, value);
    if (result?.ok) {
      setState('saved');
      onSaved(result.data);
    } else setState('error');
  }

  const isVideo = media.kind === 'VIDEO';
  return (
    <label className="block">
      <span className="sr-only">{isVideo ? 'Video title' : 'Photo description'}</span>
      <input
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setState('idle');
        }}
        onBlur={() => void save()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        disabled={disabled}
        maxLength={200}
        placeholder={
          isVideo
            ? 'Title, e.g. “Campus tour”'
            : media.kind === 'LOGO'
              ? 'Logo'
              : 'What it shows, e.g. “Science lab”'
        }
        className="h-8 w-full rounded border border-transparent bg-bg-subtle px-2 text-caption text-ink placeholder:text-ink-subtle hover:border-line focus:border-brand focus:bg-bg focus:outline-none"
      />
      {state !== 'idle' && (
        <span
          role="status"
          className={`mt-0.5 block text-caption ${state === 'error' ? 'text-danger' : 'text-ink-subtle'}`}
        >
          {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : 'Not saved. Try again.'}
        </span>
      )}
    </label>
  );
}
