'use client';

import { useState, type ComponentType } from 'react';
import { MapPinIcon } from './icons';

export type MapPoint = {
  id: number;
  name: string;
  lat: number;
  lng: number;
  /** Google Maps directions, offered when the pin is tapped. */
  directionsHref: string;
  /** The listing's profile, offered as "See details". Left out on the profile itself. */
  detailsHref?: string;
  /** The category colour; white text sits on it. */
  color: string;
  /** One or two characters drawn in the pin. */
  label: string;
};

export type MapCanvasProps = { points: MapPoint[]; label: string };

/** A street map from our own tiles (MAP_TILES_URL), or pins on a plain grid when none are set. */
const TILES_URL = process.env.NEXT_PUBLIC_MAP_TILES_URL ?? '';

/**
 * Nothing map-related downloads until someone asks for the map: the map library is about
 * 250 KB, more than the rest of the page together.
 */
export function MapPanel({
  points,
  label,
  className = '',
  buttonLabel = 'Show map',
}: {
  points: MapPoint[];
  label: string;
  className?: string;
  buttonLabel?: string;
}) {
  const [Canvas, setCanvas] = useState<ComponentType<MapCanvasProps & { tilesUrl: string }> | null>(
    null,
  );
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');

  function open() {
    setState('loading');
    const load = TILES_URL ? import('./map-canvas') : import('./map-schematic');
    load
      .then((module) => {
        setCanvas(() => module.default);
        setState('idle');
      })
      .catch(() => setState('failed'));
  }

  if (points.length === 0) return null;

  return (
    <section
      aria-label={label}
      className={`relative overflow-hidden rounded-xl border border-line bg-bg-muted ${className}`}
    >
      {Canvas ? (
        <Canvas points={points} label={label} tilesUrl={TILES_URL} />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(var(--color-line)_1px,transparent_1px)] [background-size:18px_18px] p-4 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-bg text-brand shadow-md">
            <MapPinIcon width={22} height={22} />
          </span>
          <button
            type="button"
            onClick={open}
            disabled={state === 'loading'}
            className="inline-flex h-11 items-center rounded-full bg-brand px-5 text-body-sm font-bold text-on-brand shadow-md hover:bg-brand-hover disabled:opacity-70"
          >
            {state === 'loading' ? 'Loading map…' : buttonLabel}
          </button>
          {state === 'failed' && (
            <p className="text-body-sm text-danger">
              The map did not load. Check your connection and try again.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
