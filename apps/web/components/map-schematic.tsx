'use client';

import type { MapCanvasProps } from './map-panel';

/**
 * Used while no street-map tiles are configured: the pins in their true positions relative
 * to each other, on a plain grid, with no roads. Weighs nothing and needs no network.
 */
export default function MapSchematic({ points, label }: MapCanvasProps) {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  // At least ~1 km across, so a single pin sits in the middle rather than in a corner.
  const pad = 0.006;
  const south = Math.min(...lats) - pad;
  const north = Math.max(...lats) + pad;
  const west = Math.min(...lngs) - pad;
  const east = Math.max(...lngs) + pad;
  const x = (lng: number) => 8 + ((lng - west) / (east - west)) * 84;
  const y = (lat: number) => 8 + ((north - lat) / (north - south)) * 84;

  return (
    <div role="img" aria-label={label} className="absolute inset-0 bg-[#e8eef4]">
      <div className="absolute inset-0 bg-[linear-gradient(#fff_2px,transparent_2px),linear-gradient(90deg,#fff_2px,transparent_2px)] [background-size:72px_72px] opacity-70" />
      {points.map((point) => (
        <a
          key={point.id}
          href={point.detailsHref ?? point.directionsHref}
          title={point.name}
          aria-label={point.name}
          style={{ left: `${x(point.lng)}%`, top: `${y(point.lat)}%`, background: point.color }}
          className="absolute flex h-8 min-w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white px-1.5 text-caption font-bold text-white shadow-md hover:z-10 hover:scale-110"
        >
          {point.label}
        </a>
      ))}
      <p className="absolute bottom-2 left-2 rounded-md bg-white/90 px-2 py-1 text-caption text-ink-muted">
        Positions only. Street map not set up yet.
      </p>
    </div>
  );
}
