'use client';

import { layers, namedFlavor } from '@protomaps/basemaps';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';
import type { MapCanvasProps, MapPoint } from './map-panel';

type StyleLayer = ReturnType<typeof layers>[number];

/** Icon layers need a sprite sheet and would compete with our pins, so they are left out. */
const ICON_LAYERS = new Set(['pois', 'roads_oneway', 'roads_shields']);

/**
 * English names only. A place with no English name and a non-Latin one (Telugu, Urdu) gets no
 * label: those scripts need far larger font files and shaping MapLibre does not do.
 */
const ENGLISH_NAME = [
  'case',
  ['has', 'name:en'],
  ['get', 'name:en'],
  ['has', 'script'],
  '',
  ['coalesce', ['get', 'name'], ''],
];

/** The card a tapped pin opens: offers Google Maps for directions, and the listing's page. */
function pinCard(point: MapPoint): HTMLElement {
  const card = document.createElement('div');
  card.style.cssText = 'font:14px/1.4 system-ui,sans-serif;color:#1a1033;padding:2px 2px 0';
  const name = document.createElement('p');
  name.textContent = point.name;
  name.style.cssText = 'margin:0 22px 4px 0;font-weight:700;font-size:15px';
  const ask = document.createElement('p');
  ask.textContent = 'Open Google Maps for directions?';
  ask.style.cssText = 'margin:0 0 10px;color:#4a4460';
  const go = document.createElement('a');
  go.href = point.directionsHref;
  go.target = '_blank';
  go.rel = 'noopener';
  go.textContent = 'Open Google Maps';
  go.style.cssText =
    'display:flex;justify-content:center;align-items:center;height:40px;border-radius:999px;background:#3730a3;color:#fff;font-weight:700;text-decoration:none';
  card.append(name, ask, go);
  if (point.detailsHref) {
    const details = document.createElement('a');
    details.href = point.detailsHref;
    details.textContent = 'See details';
    details.style.cssText =
      'display:flex;justify-content:center;align-items:center;height:40px;margin-top:6px;border-radius:999px;border:1px solid #ece9f5;color:#3730a3;font-weight:700;text-decoration:none';
    card.append(details);
  }
  return card;
}

/**
 * "Show my location": a blue dot where the visitor is. The position is read in the browser
 * and used only to draw the dot; it is never sent anywhere.
 */
class LocateControl implements maplibregl.IControl {
  private map?: maplibregl.Map;
  private dot?: maplibregl.Marker;
  private readonly box = document.createElement('div');
  private readonly button = document.createElement('button');
  private readonly note = document.createElement('p');
  private noteTimer = 0;

  constructor(private readonly points: MapPoint[]) {}

  onAdd(map: maplibregl.Map): HTMLElement {
    this.map = map;
    this.box.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    this.button.type = 'button';
    this.button.title = 'Show my location';
    this.button.setAttribute('aria-label', 'Show my location');
    this.button.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="margin:auto;color:#1d4ed8"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
    this.button.addEventListener('click', () => this.locate());
    this.note.setAttribute('role', 'status');
    this.note.style.cssText =
      'position:absolute;right:0;top:calc(100% + 6px);width:max-content;max-width:220px;margin:0;padding:6px 10px;border-radius:10px;background:#fff;color:#1a1033;font:13px/1.3 system-ui,sans-serif;box-shadow:0 2px 6px rgba(26,16,51,.2);display:none';
    this.box.style.position = 'relative';
    this.box.append(this.button, this.note);
    return this.box;
  }

  onRemove(): void {
    this.dot?.remove();
    this.box.remove();
  }

  locate(): void {
    if (!navigator.geolocation) return this.say('Your browser cannot share your location.');
    this.say('Finding you…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => this.show(coords.longitude, coords.latitude),
      (error) =>
        this.say(
          error.code === error.PERMISSION_DENIED
            ? 'Location is off for this site. You can allow it in your browser settings.'
            : 'Could not find your location. Try again.',
        ),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  private show(lng: number, lat: number): void {
    const map = this.map;
    if (!map) return;
    if (!this.dot) {
      const dot = document.createElement('div');
      dot.setAttribute('role', 'img');
      dot.setAttribute('aria-label', 'You are here');
      dot.title = 'You are here';
      dot.style.cssText =
        'width:18px;height:18px;border-radius:50%;background:#1d4ed8;border:3px solid #fff;box-shadow:0 0 0 6px rgba(29,78,216,.2),0 1px 4px rgba(0,0,0,.3)';
      this.dot = new maplibregl.Marker({ element: dot });
    }
    this.dot.setLngLat([lng, lat]).addTo(map);

    // Keep the places in view: frame them together with the visitor if they are nearby.
    const nearby = this.points.some(
      (p) => Math.abs(p.lat - lat) < 0.3 && Math.abs(p.lng - lng) < 0.3,
    );
    if (nearby) {
      const bounds = new maplibregl.LngLatBounds([lng, lat], [lng, lat]);
      this.points.forEach((p) => bounds.extend([p.lng, p.lat]));
      map.fitBounds(bounds, { padding: 56, maxZoom: 15 });
      this.say('');
    } else {
      this.say('You are far from these places, so the map stays on them.');
    }
  }

  private say(text: string): void {
    this.note.textContent = text;
    this.note.style.display = text ? 'block' : 'none';
    window.clearTimeout(this.noteTimer);
    if (text && text !== 'Finding you…') this.noteTimer = window.setTimeout(() => this.say(''), 5000);
  }
}

function mapLayers(): StyleLayer[] {
  return layers('protomaps', namedFlavor('light'), { lang: 'en' }).flatMap((layer) => {
    if (layer.type !== 'symbol') return [layer];
    if (ICON_LAYERS.has(layer.id)) return [];
    const font = layer.layout?.['text-font'];
    const { 'icon-image': _icon, ...layout } = layer.layout ?? {};
    return [
      {
        ...layer,
        layout: {
          ...layout,
          'text-field': ENGLISH_NAME,
          'text-font':
            Array.isArray(font) && font.every((f) => typeof f === 'string')
              ? font
              : ['Noto Sans Regular'],
        },
      } as StyleLayer,
    ];
  });
}

/**
 * OpenStreetMap streets for the city, as small tile files on our own media CDN
 * (maps/<city>/{z}/{x}/{y}.mvt), drawn by MapLibre. No map company is involved: visitors'
 * browsers only talk to our CDN. Street and area names use font files from maps/fonts/.
 */
export default function MapCanvas({
  points,
  label,
  tilesUrl,
}: MapCanvasProps & { tilesUrl: string }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!container.current) return;
    // The worker file is copied into public/ at build time (scripts/copy-map-worker.mjs).
    maplibregl.setWorkerUrl(`/vendor/maplibre-gl-worker-${maplibregl.getVersion()}.mjs`);

    const bounds = new maplibregl.LngLatBounds();
    points.forEach((point) => bounds.extend([point.lng, point.lat]));

    const map = new maplibregl.Map({
      container: container.current,
      style: {
        version: 8,
        // Fonts are shared by every city: maps/fonts/ next to maps/<city>/.
        glyphs: `${tilesUrl.replace(/\/[^/]+\/?$/, '')}/fonts/{fontstack}/{range}.pbf`,
        sources: {
          protomaps: {
            type: 'vector',
            tiles: [`${tilesUrl}/{z}/{x}/{y}.mvt`],
            minzoom: 0,
            maxzoom: 15,
            bounds: [78.2, 17.2, 78.75, 17.65],
            attribution:
              '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
          },
        },
        layers: mapLayers(),
      },
      bounds,
      fitBoundsOptions: { padding: 56, maxZoom: 15 },
      cooperativeGestures: true,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    for (const point of points) {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.title = point.name;
      pin.setAttribute('aria-label', `${point.name}: directions and details`);
      pin.textContent = point.label;
      pin.style.cssText = `display:flex;align-items:center;justify-content:center;min-width:32px;height:32px;padding:0 6px;border-radius:999px;border:2px solid #fff;background:${point.color};color:#fff;font:700 12px/1 system-ui,sans-serif;box-shadow:0 2px 6px rgba(26,16,51,.3);cursor:pointer`;
      const popup = new maplibregl.Popup({
        offset: 20,
        maxWidth: '260px',
        focusAfterOpen: true,
      }).setDOMContent(pinCard(point));
      new maplibregl.Marker({ element: pin })
        .setLngLat([point.lng, point.lat])
        .setPopup(popup)
        .addTo(map);
    }

    const locate = new LocateControl(points);
    map.addControl(locate, 'top-right');
    // If the visitor has already allowed location for this site, show the dot straight away.
    // Otherwise nothing is asked until they tap the button.
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((status) => {
        if (status.state === 'granted') locate.locate();
      })
      .catch(() => {});

    return () => map.remove();
  }, [points, tilesUrl]);

  // MapLibre's stylesheet makes its container position: relative, so it fills an absolute wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={container} role="region" aria-label={label} className="h-full w-full" />
    </div>
  );
}
