// MapLibre runs its tile decoding in a web worker loaded from a separate file, which the
// Next.js bundler does not emit. Copy it into public/ under a versioned name; the map points
// at it with setWorkerUrl (components/map-canvas.tsx). Runs before dev and build.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = dirname(require.resolve('maplibre-gl/package.json'));
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
mkdirSync('public/vendor', { recursive: true });
copyFileSync(
  join(root, 'dist/maplibre-gl-worker.mjs'),
  `public/vendor/maplibre-gl-worker-${version}.mjs`,
);
console.log(`Copied the map worker (maplibre-gl ${version}) to public/vendor/`);
