import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Prisma, type InstitutionMedia } from '@prisma/client';
import { Worker, type Job, type Queue } from 'bullmq';
import { locatorInclude, locatorOf } from '../catalog/snapshot';
import { env } from '../config/env';
import { addOutboxEvent, OutboxService } from '../core/outbox.service';
import { PrismaService } from '../core/prisma.service';
import { RedisService } from '../core/redis.service';
import { StorageService } from '../core/storage.service';
import { dominantColor, inspectImage, makeRenditions, UnusableFileError } from '../media/image-renditions';
import {
  IMAGE_FORMATS,
  MAX_IMAGE_BYTES,
  imageBaseFor,
  mediaIdOf,
  parseVariants,
  publicKeysOf,
  renditionWidths,
  sniffVideo,
  videoKeyFor,
  type MediaVariants,
  type UploadKind,
} from '../media/media-rules';
import { isAvailable, posterFrame, probeVideo } from '../media/video-tools';
import { MEDIA_QUEUE, MEDIA_QUEUE_TOKEN, type ProcessMediaJob, type PurgeMediaJob } from './media-queue';

type MediaJob = Job<ProcessMediaJob | PurgeMediaJob | Record<string, never>>;
type Tx = Prisma.TransactionClient;

interface Processed {
  width: number | null;
  height: number | null;
  durationSec: number | null;
  dominantColor: string | null;
  variants: MediaVariants;
}

/** Uploads left unfinished for this long are removed. */
const ABANDONED_AFTER_MS = 24 * 3600 * 1000;

/**
 * Turns uploads into the files the site shows. Photos become AVIF and WebP at
 * fixed widths; videos are checked, copied to the public bucket and given a
 * poster frame. Runs on its own queue so slow encodes never delay page refreshes.
 */
@Injectable()
export class MediaProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MediaProcessor.name);
  private worker?: Worker;
  private ffmpeg?: Promise<boolean>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly storage: StorageService,
    private readonly outbox: OutboxService,
    @Inject(MEDIA_QUEUE_TOKEN) private readonly queue: Queue,
  ) {}

  async onModuleInit(): Promise<void> {
    this.worker = new Worker(MEDIA_QUEUE, (job: MediaJob) => this.handle(job), {
      connection: this.redis.connection({ forQueue: true }),
      concurrency: env().MEDIA_CONCURRENCY,
    });
    this.worker.on('failed', (job, error) =>
      this.logger.warn(`Media job ${job?.name ?? '?'} ${job?.id ?? '?'} failed (attempt ${job?.attemptsMade ?? '?'}): ${error.message}`),
    );
    await this.queue.upsertJobScheduler('media-cleanup', { every: 3600_000 }, { name: 'cleanup' });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async handle(job: MediaJob): Promise<void> {
    switch (job.name) {
      case 'process': {
        const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
        return this.process((job.data as ProcessMediaJob).mediaId, finalAttempt);
      }
      case 'purge': {
        const { uploads, media } = job.data as PurgeMediaJob;
        await Promise.all([this.storage.remove('uploads', uploads), this.storage.remove('media', media)]);
        return;
      }
      case 'cleanup':
        return this.removeAbandoned();
      default:
        this.logger.warn(`Unknown media job "${job.name}"`);
    }
  }

  private async process(mediaId: number, finalAttempt: boolean): Promise<void> {
    const media = await this.prisma.institutionMedia.findUnique({ where: { id: mediaId } });
    if (!media || media.status !== 'PROCESSING') return;
    const started = Date.now();
    try {
      const result = media.kind === 'VIDEO' ? await this.processVideo(media) : await this.processImage(media);
      await this.finish(media, result);
      this.logger.log(`Media ${media.id} (${media.kind.toLowerCase()}) ready in ${Date.now() - started} ms`);
    } catch (error) {
      const unusable = error instanceof UnusableFileError;
      if (!unusable && !finalAttempt) throw error;
      await this.fail(media, unusable ? (error as Error).message : 'Processing failed. Remove the file and upload it again.');
      if (!unusable) this.logger.error(`Media ${media.id} failed: ${(error as Error).message}`);
    }
  }

  private async processImage(media: InstitutionMedia): Promise<Processed> {
    const input = await this.storage.readUpload(media.storageKey, MAX_IMAGE_BYTES);
    const { width, height } = await inspectImage(input);
    const imageBase = imageBaseFor(mediaIdOf(media.storageKey));
    const widths = await makeRenditions(input, media.kind as UploadKind, width, (r) =>
      this.storage.putPublic(`${imageBase}.${r.width}.${r.format}`, r.body, `image/${r.format}`),
    );
    return {
      width,
      height,
      durationSec: null,
      dominantColor: await dominantColor(input),
      variants: { imageBase, widths, formats: [...IMAGE_FORMATS], video: null },
    };
  }

  private async processVideo(media: InstitutionMedia): Promise<Processed> {
    const container = sniffVideo(await this.storage.readUploadHead(media.storageKey));
    if (!container) throw new UnusableFileError('This file is not an MP4 or WebM video.');
    const id = mediaIdOf(media.storageKey);
    const video = videoKeyFor(id, container);
    await this.storage.publishUpload(media.storageKey, video, container === 'mp4' ? 'video/mp4' : 'video/webm');

    const result: Processed = {
      width: null,
      height: null,
      durationSec: null,
      dominantColor: null,
      variants: { imageBase: null, widths: [], formats: [...IMAGE_FORMATS], video },
    };
    if (!(await this.hasFfmpeg())) return result;

    const config = env();
    const url = await this.storage.presignDownload(media.storageKey);
    try {
      Object.assign(result, await probeVideo(config.FFPROBE_PATH, url, container));
    } catch {
      throw new UnusableFileError('This video could not be read. Export it as MP4 (H.264) and upload it again.');
    }
    const frame = await posterFrame(config.FFMPEG_PATH, url, container, result.durationSec);
    const { width } = await inspectImage(frame);
    const imageBase = imageBaseFor(id);
    result.variants.widths = await makeRenditions(frame, 'VIDEO', width, (r) =>
      this.storage.putPublic(`${imageBase}.${r.width}.${r.format}`, r.body, `image/${r.format}`),
    );
    result.variants.imageBase = imageBase;
    result.dominantColor = await dominantColor(frame);
    return result;
  }

  /** Marks the item ready, retires the logo or cover it replaces and refreshes the listing's pages. */
  private async finish(media: InstitutionMedia, result: Processed): Promise<void> {
    let superseded = false;
    await this.prisma.$transaction(async (tx) => {
      // The editor may have removed it while it was processing.
      const current = await tx.institutionMedia.findUnique({ where: { id: media.id }, select: { status: true } });
      if (current?.status !== 'PROCESSING') {
        superseded = true;
        await this.queuePurge(tx, media.id, [], publicKeysOf(result.variants));
        return;
      }

      const single = media.kind === 'LOGO' || media.kind === 'COVER';
      if (single) {
        // A newer logo or cover wins, even if this one finished later.
        const newer = await tx.institutionMedia.count({
          where: { institutionId: media.institutionId, kind: media.kind, id: { gt: media.id }, status: { not: 'FAILED' } },
        });
        if (newer > 0) {
          superseded = true;
          await tx.institutionMedia.delete({ where: { id: media.id } });
          await this.queuePurge(tx, media.id, [media.storageKey], publicKeysOf(result.variants));
          return;
        }
      }

      await tx.institutionMedia.update({
        where: { id: media.id },
        data: {
          status: 'READY',
          width: result.width,
          height: result.height,
          durationSec: result.durationSec,
          dominantColor: result.dominantColor,
          variants: result.variants as unknown as Prisma.InputJsonValue,
          failureReason: null,
          processedAt: new Date(),
        },
      });

      if (single) {
        const older = await tx.institutionMedia.findMany({
          where: { institutionId: media.institutionId, kind: media.kind, id: { lt: media.id } },
        });
        if (older.length) {
          await tx.institutionMedia.deleteMany({ where: { id: { in: older.map((m) => m.id) } } });
          await this.queuePurge(
            tx,
            media.id,
            older.map((m) => m.storageKey),
            older.flatMap((m) => publicKeysOf(parseVariants(m.variants))),
          );
        }
      }
      await this.refreshListing(tx, media.institutionId);
    });
    if (superseded) this.logger.log(`Media ${media.id} was replaced or removed while processing`);
    this.outbox.kick();
  }

  private async fail(media: InstitutionMedia, reason: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.institutionMedia.updateMany({
        where: { id: media.id, status: 'PROCESSING' },
        data: { status: 'FAILED', failureReason: reason.slice(0, 300), processedAt: new Date() },
      });
      // Remove any renditions written before the failure.
      if (updated.count) await this.queuePurge(tx, media.id, [], this.possibleKeys(media));
    });
    this.outbox.kick();
  }

  /** Deletes uploads that were started but never finished. */
  private async removeAbandoned(): Promise<void> {
    const stale = await this.prisma.institutionMedia.findMany({
      where: { status: 'UPLOADING', createdAt: { lt: new Date(Date.now() - ABANDONED_AFTER_MS) } },
      take: 500,
    });
    if (!stale.length) return;
    await this.prisma.$transaction(async (tx) => {
      await tx.institutionMedia.deleteMany({ where: { id: { in: stale.map((m) => m.id) }, status: 'UPLOADING' } });
      await this.queuePurge(tx, stale[0].id, stale.map((m) => m.storageKey), []);
    });
    this.outbox.kick();
    this.logger.log(`Removed ${stale.length} unfinished upload(s)`);
  }

  private async refreshListing(tx: Tx, institutionId: number): Promise<void> {
    const institution = await tx.institution.findUnique({ where: { id: institutionId }, include: locatorInclude });
    if (!institution || institution.publicationStatus !== 'PUBLISHED') return;
    await addOutboxEvent(tx, {
      type: 'listing.changed',
      aggregateId: String(institutionId),
      payload: { institutionId, before: locatorOf(institution) },
    });
  }

  private queuePurge(tx: Tx, mediaId: number, uploads: string[], media: string[]): Promise<unknown> {
    if (!uploads.length && !media.length) return Promise.resolve();
    return addOutboxEvent(tx, { type: 'media.purge', aggregateId: String(mediaId), payload: { uploads, media } });
  }

  /** Every public file this item could have, for cleaning up after a failure. */
  private possibleKeys(media: InstitutionMedia): string[] {
    const id = mediaIdOf(media.storageKey);
    return publicKeysOf({
      imageBase: imageBaseFor(id),
      widths: renditionWidths(media.kind as UploadKind, Number.MAX_SAFE_INTEGER),
      formats: [...IMAGE_FORMATS],
      video: media.kind === 'VIDEO' ? videoKeyFor(id, media.mimeType === 'video/webm' ? 'webm' : 'mp4') : null,
    });
  }

  private hasFfmpeg(): Promise<boolean> {
    this.ffmpeg ??= (async () => {
      const config = env();
      const ok = (await isAvailable(config.FFMPEG_PATH)) && (await isAvailable(config.FFPROBE_PATH));
      if (!ok) this.logger.warn('ffmpeg or ffprobe not found: videos are published without a poster image');
      return ok;
    })();
    return this.ffmpeg;
  }
}
