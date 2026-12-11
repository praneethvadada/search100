/**
 * Uploads a city's street-map tiles to the media bucket, under maps/<city>/{z}/{x}/{y}.mvt:
 *   pnpm maps:upload <tiles-folder> [city]        (city defaults to hyderabad)
 *
 * The folder is what `pnpm maps:extract` writes: gzipped vector tiles cut from an OpenStreetMap
 * build (see docs/deploy.md, "Street map"), and label fonts in fonts/, which go to
 * maps/fonts/<font>/<range>.pbf and are shared by every city. Everything is stored gzipped
 * with Content-Encoding: gzip and cached for a week: a refresh replaces files in place.
 */
import '../src/config/load-env';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { StorageService } from '../src/core/storage.service';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return path.endsWith('.mvt') || path.endsWith('.pbf') ? [path] : [];
  });
}

async function main(): Promise<void> {
  const [folder, city = 'hyderabad'] = process.argv.slice(2);
  if (!folder) throw new Error('Usage: pnpm maps:upload <tiles-folder> [city]');
  if (!/^[a-z0-9-]+$/.test(city)) throw new Error('City must be a slug, like hyderabad.');

  const storage = new StorageService();
  const queue = files(folder);
  const total = queue.length;
  let done = 0;
  let bytes = 0;

  async function worker(): Promise<void> {
    for (let path = queue.shift(); path; path = queue.shift()) {
      const name = relative(folder, path).split('\\').join('/');
      const isFont = name.startsWith('fonts/');
      // Tiles are gzipped by maps:extract; font files arrive plain.
      const body = isFont ? gzipSync(readFileSync(path), { level: 9 }) : readFileSync(path);
      await storage.client.send(
        new PutObjectCommand({
          Bucket: storage.mediaBucket,
          Key: isFont ? `maps/${name}` : `maps/${city}/${name}`,
          Body: body,
          ContentType: isFont ? 'application/x-protobuf' : 'application/vnd.mapbox-vector-tile',
          ContentEncoding: 'gzip',
          CacheControl: 'public, max-age=604800, stale-while-revalidate=2592000',
        }),
      );
      bytes += body.length;
      if (++done % 500 === 0) console.log(`${done} of ${total}`);
    }
  }

  await Promise.all(Array.from({ length: 16 }, worker));
  console.log(
    `Uploaded ${done} files (${(bytes / 1e6).toFixed(1)} MB) to ${storage.mediaBucket}/maps/`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
