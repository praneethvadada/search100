import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type InstitutionMedia } from '@prisma/client';
import type { AdminMedia, UploadTicket } from '@search100/contracts';
import { locatorInclude, locatorOf } from '../catalog/snapshot';
import { ulid } from '../common/ids';
import { addOutboxEvent, OutboxService } from '../core/outbox.service';
import { PrismaService } from '../core/prisma.service';
import { StorageService } from '../core/storage.service';
import {
  IMAGE_FORMATS,
  MAX_PER_LISTING,
  checkUpload,
  imageBaseFor,
  mediaIdOf,
  originalKey,
  parseVariants,
  publicKeysOf,
  renditionWidths,
  videoKeyFor,
  type UploadKind,
} from '../media/media-rules';
import type { ReorderMedia, StartUpload, UpdateMedia } from './media.schemas';

type Tx = Prisma.TransactionClient;

/** How long a signed upload URL stays valid. */
const UPLOAD_URL_SECONDS = 15 * 60;
const KIND_LABEL: Record<UploadKind, string> = { LOGO: 'logo', COVER: 'cover photo', GALLERY: 'photos', VIDEO: 'videos' };

/**
 * Photos and videos of a listing. The browser uploads straight to S3 with a
 * signed URL, then calls complete(); the media worker makes the public files
 * and refreshes the listing's pages when they are ready.
 */
@Injectable()
export class AdminMediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly outbox: OutboxService,
  ) {}

  async list(institutionId: number): Promise<AdminMedia[]> {
    const rows = await this.prisma.institutionMedia.findMany({
      where: { institutionId, kind: { in: ['LOGO', 'COVER', 'GALLERY', 'VIDEO'] } },
      orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => this.toAdmin(row));
  }

  async startUpload(institutionId: number, input: StartUpload, actorId: number): Promise<UploadTicket> {
    const institution = await this.prisma.institution.findFirst({
      where: { id: institutionId, deletedAt: null },
      select: { publicId: true },
    });
    if (!institution) throw new NotFoundException();

    const check = checkUpload(input.kind, input.contentType, input.size);
    if (!check.ok) throw new BadRequestException(check.message);

    const kind = input.kind;
    if (kind === 'GALLERY' || kind === 'VIDEO') {
      const count = await this.prisma.institutionMedia.count({
        where: { institutionId, kind, status: { not: 'FAILED' } },
      });
      if (count >= MAX_PER_LISTING[kind]) {
        throw new BadRequestException(
          `This listing already has ${MAX_PER_LISTING[kind]} ${KIND_LABEL[kind]}. Remove one before adding another.`,
        );
      }
    }

    const last = await this.prisma.institutionMedia.findFirst({
      where: { institutionId, kind },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    const key = originalKey(institution.publicId, ulid().toLowerCase(), check.extension);
    const row = await this.prisma.institutionMedia.create({
      data: {
        institutionId,
        kind,
        status: 'UPLOADING',
        storageKey: key,
        mimeType: input.contentType.toLowerCase(),
        byteSize: input.size,
        originalName: input.fileName.slice(0, 200),
        sortOrder: (last?.sortOrder ?? -1) + 1,
        uploadedById: actorId,
      },
    });
    const url = await this.storage.presignUpload(key, row.mimeType, input.size, UPLOAD_URL_SECONDS);
    return {
      media: this.toAdmin(row),
      upload: {
        url,
        method: 'PUT',
        headers: { 'Content-Type': row.mimeType },
        expiresAt: new Date(Date.now() + UPLOAD_URL_SECONDS * 1000).toISOString(),
      },
    };
  }

  /** Called by the browser once its PUT to S3 succeeded. Safe to call twice. */
  async completeUpload(mediaId: number, actorId: number): Promise<AdminMedia> {
    const media = await this.find(mediaId);
    if (media.status !== 'UPLOADING') return this.toAdmin(media);

    const stored = await this.storage.headUpload(media.storageKey);
    if (!stored) throw new BadRequestException('The file has not arrived yet. Upload it again.');
    if (stored.size !== media.byteSize) {
      throw new BadRequestException('The uploaded file is not the one that was announced. Upload it again.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.institutionMedia.update({ where: { id: media.id }, data: { status: 'PROCESSING' } });
      await addOutboxEvent(tx, { type: 'media.uploaded', aggregateId: String(media.id), payload: { mediaId: media.id } });
      await this.audit(tx, actorId, 'media.upload', media, { kind: media.kind, file: media.originalName });
    });
    this.outbox.kick();
    return this.toAdmin(await this.find(mediaId));
  }

  async update(mediaId: number, input: UpdateMedia, actorId: number): Promise<AdminMedia> {
    const media = await this.find(mediaId);
    await this.prisma.$transaction(async (tx) => {
      await tx.institutionMedia.update({ where: { id: media.id }, data: { alt: input.alt } });
      await this.audit(tx, actorId, 'media.update', media, { alt: input.alt });
      if (media.status === 'READY') await this.refreshListing(tx, media.institutionId);
    });
    this.outbox.kick();
    return this.toAdmin(await this.find(mediaId));
  }

  async reorder(institutionId: number, input: ReorderMedia, actorId: number): Promise<AdminMedia[]> {
    const rows = await this.prisma.institutionMedia.findMany({
      where: { institutionId, kind: input.kind },
      select: { id: true },
    });
    const known = new Set(rows.map((r) => r.id));
    if (input.ids.length !== known.size || input.ids.some((id) => !known.has(id))) {
      throw new BadRequestException('Send every item of this kind exactly once.');
    }
    await this.prisma.$transaction(async (tx) => {
      for (const [index, id] of input.ids.entries()) {
        await tx.institutionMedia.update({ where: { id }, data: { sortOrder: index } });
      }
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'media.reorder',
          entityType: 'institution',
          entityId: String(institutionId),
          changes: { kind: input.kind, ids: input.ids },
        },
      });
      await this.refreshListing(tx, institutionId);
    });
    this.outbox.kick();
    return this.list(institutionId);
  }

  async remove(mediaId: number, actorId: number): Promise<void> {
    const media = await this.find(mediaId);
    await this.prisma.$transaction(async (tx) => {
      await tx.institutionMedia.delete({ where: { id: media.id } });
      await addOutboxEvent(tx, {
        type: 'media.purge',
        aggregateId: String(media.id),
        payload: { uploads: [media.storageKey], media: this.publicKeys(media) },
      });
      await this.audit(tx, actorId, 'media.delete', media, { kind: media.kind, file: media.originalName });
      if (media.status === 'READY') await this.refreshListing(tx, media.institutionId);
    });
    this.outbox.kick();
  }

  /** The listing a photo or video belongs to (for ownership checks in the owner panel). */
  async institutionIdOf(mediaId: number): Promise<number> {
    return (await this.find(mediaId)).institutionId;
  }

  // ───────────────────────── helpers ─────────────────────────

  private async find(mediaId: number): Promise<InstitutionMedia> {
    const media = await this.prisma.institutionMedia.findUnique({ where: { id: mediaId } });
    if (!media) throw new NotFoundException();
    return media;
  }

  /** Files written for an item, or every file it could have if processing never finished. */
  private publicKeys(media: InstitutionMedia): string[] {
    const variants = parseVariants(media.variants);
    if (variants && media.status === 'READY') return publicKeysOf(variants);
    const id = mediaIdOf(media.storageKey);
    return publicKeysOf({
      imageBase: imageBaseFor(id),
      widths: renditionWidths(media.kind as UploadKind, Number.MAX_SAFE_INTEGER),
      formats: [...IMAGE_FORMATS],
      video: media.kind === 'VIDEO' ? videoKeyFor(id, media.mimeType === 'video/webm' ? 'webm' : 'mp4') : null,
    });
  }

  /** A stored item as the panels see it. */
  toAdmin(media: InstitutionMedia): AdminMedia {
    const variants = parseVariants(media.variants);
    const ready = media.status === 'READY' && variants;
    const widths = ready ? [...variants.widths].sort((a, b) => a - b) : [];
    const thumbWidth = widths.find((w) => w >= 384) ?? widths[widths.length - 1];
    const image = (width: number | undefined) =>
      ready && variants.imageBase && width ? this.storage.publicUrl(`${variants.imageBase}.${width}.webp`) : null;
    return {
      id: media.id,
      kind: media.kind as AdminMedia['kind'],
      status: media.status,
      thumbnailUrl: image(thumbWidth),
      url: ready && variants.video ? this.storage.publicUrl(variants.video) : image(widths[widths.length - 1]),
      width: media.width,
      height: media.height,
      durationSec: media.durationSec,
      alt: media.alt,
      originalName: media.originalName,
      byteSize: media.byteSize,
      failureReason: media.failureReason,
      createdAt: media.createdAt.toISOString(),
    };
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

  private audit(tx: Tx, actorId: number, action: string, media: InstitutionMedia, changes: Record<string, unknown>) {
    return tx.auditLog.create({
      data: {
        actorId,
        action,
        entityType: 'institution',
        entityId: String(media.institutionId),
        changes: { mediaId: media.id, ...changes } as Prisma.InputJsonValue,
      },
    });
  }
}
