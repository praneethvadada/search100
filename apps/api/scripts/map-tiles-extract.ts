/**
 * Cuts a city's street-map tiles out of a Protomaps OpenStreetMap daily build, reading only
 * the parts it needs over HTTP range requests (the whole build is about 140 GB):
 *   pnpm maps:extract <out-folder> [build-url]
 *
 * Builds are listed at https://maps.protomaps.com/builds/ (URL form:
 * https://build.protomaps.com/YYYYMMDD.pmtiles). Writes <out>/{z}/{x}/{y}.mvt, gzipped,
 * zoom 0–15. Hyderabad comes to about 3,000 tiles. Tiles already in the folder are kept, so a
 * run that stops halfway can be started again.
 *
 * Also fetches the label fonts into <out>/fonts/ (Latin characters only: the map shows English
 * names) from the Protomaps assets repository. Then run `pnpm maps:upload <out-folder>`.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';

/** The area the map covers. Keep in step with the bounds in apps/web/components/map-canvas.tsx. */
const BOUNDS = { west: 78.2, south: 17.2, east: 78.75, north: 17.65 };
const MAX_ZOOM = 15;

/** Fonts the map's labels use, and the character ranges English names need. */
const FONTS = ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic'];
const FONT_RANGES = ['0-255', '256-511', '8192-8447'];
const FONTS_URL = 'https://raw.githubusercontent.com/protomaps/basemaps-assets/main/fonts';

async function withRetries<T>(task: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
}

async function fetchFonts(out: string): Promise<void> {
  for (const font of FONTS) {
    mkdirSync(`${out}/fonts/${font}`, { recursive: true });
    for (const range of FONT_RANGES) {
      const path = `${out}/fonts/${font}/${range}.pbf`;
      if (existsSync(path)) continue;
      const body = await withRetries(async () => {
        const response = await fetch(`${FONTS_URL}/${encodeURIComponent(font)}/${range}.pbf`, {
          signal: AbortSignal.timeout(60_000),
        });
        if (!response.ok) throw new Error(`${font} ${range}: HTTP ${response.status}`);
        return Buffer.from(await response.arrayBuffer());
      });
      writeFileSync(path, body);
    }
  }
  console.log(`Fonts: ${FONTS.length} × ${FONT_RANGES.length} files in ${out}/fonts`);
}

const lon2x = (lon: number, z: number) => Math.floor(((lon + 180) / 360) * 2 ** z);
const lat2y = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
};

function yesterdaysBuild(): string {
  const day = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10).replaceAll('-', '');
  return `https://build.protomaps.com/${day}.pmtiles`;
}

async function main(): Promise<void> {
  const [out, url = yesterdaysBuild()] = process.argv.slice(2);
  if (!out) throw new Error('Usage: pnpm maps:extract <out-folder> [build-url]');
  await fetchFonts(out);
  const archive = new PMTiles(url);

  const jobs: [number, number, number][] = [];
  for (let z = 0; z <= MAX_ZOOM; z++)
    for (let x = lon2x(BOUNDS.west, z); x <= lon2x(BOUNDS.east, z); x++)
      for (let y = lat2y(BOUNDS.north, z); y <= lat2y(BOUNDS.south, z); y++)
        if (!existsSync(`${out}/${z}/${x}/${y}.mvt`)) jobs.push([z, x, y]);
  if (jobs.length === 0) return console.log('Tiles: all already in the folder');
  console.log(`Reading ${jobs.length} tiles from ${url}`);

  let done = 0;
  let bytes = 0;
  async function worker(): Promise<void> {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [z, x, y] = job;
      const tile = await withRetries(() => archive.getZxy(z, x, y));
      if (tile?.data.byteLength) {
        const gz = gzipSync(Buffer.from(tile.data), { level: 9 });
        mkdirSync(`${out}/${z}/${x}`, { recursive: true });
        writeFileSync(`${out}/${z}/${x}/${y}.mvt`, gz);
        bytes += gz.length;
      }
      if (++done % 500 === 0) console.log(`${done} tiles, ${(bytes / 1e6).toFixed(1)} MB`);
    }
  }
  await Promise.all(Array.from({ length: 12 }, worker));
  console.log(`Done: ${done} tiles, ${(bytes / 1e6).toFixed(1)} MB in ${out}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
