/**
 * Prepares the two buckets and checks they behave as the site expects:
 *   pnpm storage:setup
 *
 * - Creates the uploads and media buckets if they are missing.
 * - Lets the admin panel's origin upload to the uploads bucket from the browser (CORS).
 * - Checks that the media bucket can be read through MEDIA_CDN_URL and that
 *   the uploads bucket cannot.
 *
 * Making the media bucket public is not done here. On Amazon S3 it is served
 * through CloudFront (see docs/deploy.md); the SeaweedFS server in
 * docker-compose.yml allows anonymous reads of search100-media only.
 */
import '../src/config/load-env';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
  PutObjectCommand,
  type BucketLocationConstraint,
} from '@aws-sdk/client-s3';
import { env } from '../src/config/env';
import { StorageService } from '../src/core/storage.service';

async function main(): Promise<void> {
  const config = env();
  const storage = new StorageService();
  const { client } = storage;

  for (const bucket of [storage.uploadsBucket, storage.mediaBucket]) {
    try {
      await client.send(new HeadBucketCommand({ Bucket: bucket }));
      console.log(`Bucket ${bucket}: exists`);
    } catch {
      await client.send(
        new CreateBucketCommand({
          Bucket: bucket,
          ...(config.S3_ENDPOINT || config.S3_REGION === 'us-east-1'
            ? {}
            : { CreateBucketConfiguration: { LocationConstraint: config.S3_REGION as BucketLocationConstraint } }),
        }),
      );
      console.log(`Bucket ${bucket}: created`);
    }
  }

  try {
    await client.send(
      new PutBucketCorsCommand({
        Bucket: storage.uploadsBucket,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: [config.ADMIN_ORIGIN, config.OWNER_ORIGIN],
              AllowedMethods: ['PUT'],
              AllowedHeaders: ['content-type'],
              ExposeHeaders: ['ETag'],
              MaxAgeSeconds: 3600,
            },
          ],
        },
      }),
    );
    console.log(`Uploads from ${config.ADMIN_ORIGIN} and ${config.OWNER_ORIGIN}: allowed (CORS)`);
  } catch (error) {
    // SeaweedFS sets CORS with its -s3.allowedOrigins flag instead. On AWS the
    // app's own keys are not allowed to change bucket settings.
    console.log(
      config.S3_ENDPOINT
        ? `Uploads CORS: set by the storage server (${(error as Error).name})`
        : `Uploads CORS: not changed (${(error as Error).name}). Set it on the bucket as docs/deploy.md describes.`,
    );
  }

  // Write a probe file to each bucket and read it back without credentials.
  const probe = `setup-check-${Date.now()}.txt`;
  await client.send(new PutObjectCommand({ Bucket: storage.mediaBucket, Key: probe, Body: 'ok', ContentType: 'text/plain' }));
  await client.send(new PutObjectCommand({ Bucket: storage.uploadsBucket, Key: probe, Body: 'ok', ContentType: 'text/plain' }));
  try {
    const publicRead = await fetch(storage.publicUrl(probe));
    const uploadsUrl = config.S3_ENDPOINT
      ? `${config.S3_ENDPOINT.replace(/\/$/, '')}/${storage.uploadsBucket}/${probe}`
      : `https://${storage.uploadsBucket}.s3.${config.S3_REGION}.amazonaws.com/${probe}`;
    const privateRead = await fetch(uploadsUrl);

    const mediaOk = publicRead.ok;
    const uploadsOk = !privateRead.ok;
    console.log(`Media bucket readable at ${config.MEDIA_CDN_URL}: ${mediaOk ? 'yes' : `NO (HTTP ${publicRead.status})`}`);
    console.log(`Uploads bucket private: ${uploadsOk ? 'yes' : 'NO, anyone can read the original files'}`);
    if (!mediaOk || !uploadsOk) process.exitCode = 1;
  } finally {
    await client.send(new DeleteObjectCommand({ Bucket: storage.mediaBucket, Key: probe }));
    await client.send(new DeleteObjectCommand({ Bucket: storage.uploadsBucket, Key: probe }));
    storage.onApplicationShutdown();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
