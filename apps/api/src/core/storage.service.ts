import {
  CopyObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { env } from '../config/env';
import { IMMUTABLE_CACHE } from '../media/media-rules';

export interface StoredObject {
  size: number;
  contentType: string | null;
}

/**
 * Amazon S3, or any S3-compatible server in development. Two buckets: uploads
 * (private, the files as uploaded) and media (public through the CDN, the
 * resized copies the site shows). Browsers upload straight to S3 with a
 * signed URL, so large videos never pass through the VPS.
 */
@Injectable()
export class StorageService implements OnApplicationShutdown {
  readonly client: S3Client;
  readonly uploadsBucket: string;
  readonly mediaBucket: string;
  private readonly cdnUrl: string;

  constructor() {
    const config = env();
    this.uploadsBucket = config.S3_UPLOADS_BUCKET;
    this.mediaBucket = config.S3_MEDIA_BUCKET;
    this.cdnUrl = config.MEDIA_CDN_URL;
    this.client = new S3Client({
      region: config.S3_REGION,
      endpoint: config.S3_ENDPOINT,
      forcePathStyle: config.S3_FORCE_PATH_STYLE,
      credentials:
        config.S3_ACCESS_KEY_ID && config.S3_SECRET_ACCESS_KEY
          ? { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY }
          : undefined,
      // Checksums only where S3 requires them. The SDK's default checksum
      // headers break browser uploads to signed URLs and some S3-compatible servers.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  onApplicationShutdown(): void {
    this.client.destroy();
  }

  /** Public URL of a file in the media bucket. */
  publicUrl(key: string): string {
    return `${this.cdnUrl}/${key}`;
  }

  /**
   * A URL the browser can PUT exactly one file to. The type and size are part
   * of the signature, so S3 refuses any other file.
   */
  presignUpload(key: string, contentType: string, size: number, expiresInSeconds: number): Promise<string> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({ Bucket: this.uploadsBucket, Key: key, ContentType: contentType, ContentLength: size }),
      { expiresIn: expiresInSeconds, signableHeaders: new Set(['content-type', 'content-length']) },
    );
  }

  /** A short-lived URL for reading an original, e.g. for ffmpeg. */
  presignDownload(key: string, expiresInSeconds = 600): Promise<string> {
    return getSignedUrl(this.client, new GetObjectCommand({ Bucket: this.uploadsBucket, Key: key }), {
      expiresIn: expiresInSeconds,
    });
  }

  /** Size and type of an uploaded original, or null if it is not there. */
  async headUpload(key: string): Promise<StoredObject | null> {
    try {
      const head = await this.client.send(new HeadObjectCommand({ Bucket: this.uploadsBucket, Key: key }));
      return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? null };
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  /** Reads an original into memory, refusing anything over `maxBytes`. */
  async readUpload(key: string, maxBytes: number): Promise<Buffer> {
    const response = await this.client.send(new GetObjectCommand({ Bucket: this.uploadsBucket, Key: key }));
    if ((response.ContentLength ?? 0) > maxBytes) throw new Error(`File is larger than ${maxBytes} bytes`);
    const bytes = await response.Body?.transformToByteArray();
    if (!bytes) throw new Error('Empty response from storage');
    return Buffer.from(bytes);
  }

  /** The first bytes of an original, to check what kind of file it really is. */
  async readUploadHead(key: string, length = 64): Promise<Buffer> {
    const response = await this.client.send(
      new GetObjectCommand({ Bucket: this.uploadsBucket, Key: key, Range: `bytes=0-${length - 1}` }),
    );
    return Buffer.from((await response.Body?.transformToByteArray()) ?? new Uint8Array());
  }

  /** Writes a public file. Keys never change content, so the CDN may cache them forever. */
  async putPublic(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.mediaBucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: IMMUTABLE_CACHE,
      }),
    );
  }

  /** Copies an original into the public bucket unchanged (used for videos). */
  async publishUpload(sourceKey: string, targetKey: string, contentType: string): Promise<void> {
    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.mediaBucket,
        Key: targetKey,
        CopySource: `${this.uploadsBucket}/${sourceKey.split('/').map(encodeURIComponent).join('/')}`,
        MetadataDirective: 'REPLACE',
        ContentType: contentType,
        CacheControl: IMMUTABLE_CACHE,
      }),
    );
  }

  /** Deletes files in batches of 1,000 (the S3 limit). Missing keys are not an error. */
  async remove(bucket: 'uploads' | 'media', keys: string[]): Promise<void> {
    const name = bucket === 'uploads' ? this.uploadsBucket : this.mediaBucket;
    for (let i = 0; i < keys.length; i += 1000) {
      const batch = keys.slice(i, i + 1000);
      const result = await this.client.send(
        new DeleteObjectsCommand({
          Bucket: name,
          Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
        }),
      );
      const failed = (result.Errors ?? []).filter((e) => e.Code !== 'NoSuchKey');
      if (failed.length) throw new Error(`Could not delete ${failed.length} file(s): ${failed[0].Code} ${failed[0].Message}`);
    }
  }
}

export function isNotFound(error: unknown): boolean {
  return (
    error instanceof S3ServiceException &&
    (error.name === 'NotFound' || error.name === 'NoSuchKey' || error.$metadata.httpStatusCode === 404)
  );
}
