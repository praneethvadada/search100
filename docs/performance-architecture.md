# Fast data: how the platform fetches and shows data

**Goal:** every public page is usable in under 2 seconds on a mid-range Android phone over 4G, search suggestions feel instant, and the admin panel stays quick with large tables.

## The core idea

Public visitors are anonymous and the platform collects nothing about them, so **every public page is the same for everyone**. That means whole pages can be cached as finished HTML on a CDN close to the visitor, and most requests never reach the VPS.

The second idea: **do the work when data is saved, not when it is read.** When an admin saves a listing, the system prepares everything pages need. When a visitor opens a page, the data is already assembled.

## Read path (a visitor opens a page)

```
Visitor ─► CDN edge (Indian points of presence)
             │  HIT, most requests: cached HTML, JSON, images (~20–60 ms)
             ▼  MISS
          NGINX on the VPS ─► Next.js (Server Components + ISR page cache)
                                 │  one "page" request per page
                                 ▼
                              NestJS API ─► Redis (snapshots, search cache)
                                        ├─► MySQL FULLTEXT + spatial (search now; OpenSearch later)
                                        └─► MySQL (source of truth, lookups by key)

Images and video: Browser ─► CDN ─► S3   (never through the VPS)
```

## Write path (an admin or merchant saves)

```
Save listing ─► NestJS ─► MySQL: one transaction writes the change + an "outbox" row
                               │
              BullMQ worker (on Redis) reads the outbox and:
                ├─ rebuilds the listing snapshot (card JSON + profile JSON)
                ├─ (later) updates the OpenSearch document
                ├─ drops the Redis page payloads tagged with the affected pages
                ├─ tells Next.js to revalidate the same tags  (POST /api/revalidate/)
                ├─ purges those page URLs from the CDN
                └─ checks again 5 seconds later, in case a page was rebuilt mid-change
```

**Page tags** (`packages/contracts/cache-tags.js`, shared by the API, the worker and the web):

- `x:<path>` is exactly one page; `t:<path>` is that page and everything below it.
- A page carries `all`, its own `x:` tag, and a `t:` tag for each ancestor at least two segments deep. `/hyderabad/kukatpally/schools/cbse/page-2/` carries `t:/hyderabad/kukatpally/`, `t:/hyderabad/kukatpally/schools/` and so on.
- When a listing changes, the worker refreshes `x:/` (home), `x:/<city>/`, `t:/<city>/<area>/`, `t:/<city>/<category>/` for each of its categories, its profile, and the sitemap: for both its old and new place if it moved. Pages in other areas stay cached.
- Taxonomy changes (new area, renamed category) refresh `all`.

Measured on the local production build: an admin edit appeared on the affected listing page **0.33 s** after the save, while an unrelated area page kept being served from cache.

Visitors see the change within seconds, and nothing depends on guessing a cache timeout. The outbox row is written in the same transaction as the change, so no update is ever lost even if a worker restarts.

## 1. How each page renders

| Page | Example | Rendering | Caching |
| --- | --- | --- | --- |
| Home | `/` | Static, rebuilt when content changes | `s-maxage=3600` + `stale-while-revalidate`; purged on change |
| City, area, category and board pages | `/hyderabad/kukatpally/schools/cbse/` | ISR: built on first visit, then served from cache | Same; revalidated by page tag |
| Institution profile | `/institution/sunrise-high-school-kukatpally/` | ISR per slug | `s-maxage=86400`; revalidated by page tag |
| Article (later) | `/articles/how-to-choose-a-school/` | Static or ISR | CDN 7 days |
| Search results | `/search/?q=…` | Rendered per request, `noindex`, disallowed in robots.txt | Not cached as HTML; the API caches results in Redis (5 minutes) and its JSON carries `s-maxage=60` |
| Autocomplete | `/api/v1/suggest/?q=…` | JSON from Redis | Browser 1 minute, CDN 5 minutes, Redis 10 minutes |
| Admin panel | `admin.example.com` | Server-rendered per request behind sign-in | `private, no-store`, never on the CDN |

Rules:

- **Data comes with the HTML.** Public pages fetch data in Server Components on the server. No `useEffect` fetching before first paint.
- **One request per page.** NestJS exposes page endpoints (`GET /v1/pages/home`, `GET /v1/pages/landing?path=/hyderabad/kukatpally/schools/`, `GET /v1/pages/profile/:slug`) that return everything a page needs in one response, including nearby listings and facet counts. No request waterfalls, no N+1 calls. The landing endpoint reads the path itself, so redirects (upper case, `page-1`) and 404s are decided in one place.
- **Nothing slow to stream yet.** Below-the-fold extras are precomputed into the same payload. If a slow section appears later (related articles), render it inside `<Suspense>`.
- **URLs are lower-case before the cache.** `apps/web/proxy.ts` redirects any path with capitals. The page cache stores pages as files, and on a case-insensitive disk (the macOS default) a cached "redirect to lower case" would otherwise answer the lower-case URL too, and loop.
- **Location lives in the URL path, not in cookies.** The same URL is the same page for everyone, so it stays cacheable and indexable.
- **Pre-build only the home page at deploy** (the build needs the API running). Everything else builds on its first visit and stays cached.
- If more than one Next.js instance runs later, give them a shared Redis cache handler so the ISR cache is shared.

## 2. Prepare data when it is saved (snapshots)

- On every change the worker builds two JSON documents per listing: **card** (about 1 KB, exactly what a ListingCard shows) and **profile** (everything the profile page shows). They are stored in the `listing_snapshots` table.
- A profile page reads one snapshot by slug: one key lookup instead of joining ten tables per request.
- A results page gets the IDs for the page from an indexed query, then all the cards in one `IN (…)` read of snapshots. The finished page payload is cached in Redis under its page tags, so a repeat costs about 1 ms.
- **Taxonomy and the location tree are small** (categories, boards, cities → areas → localities). The API keeps them in memory and reloads on change, so slugs resolve without a query. Later: publish them as hash-named JSON on the CDN for a client-side location picker.

## 3. Search

- **Start simple:** while listings are few (roughly under 20,000), use MySQL FULLTEXT plus a spatial index (`POINT SRID 4326`) behind a `SearchService` interface, with results cached in Redis.
- **Grow into OpenSearch** by swapping the implementation behind the same interface; callers don't change.
- The OpenSearch index has a `geo_point` for distance, keyword fields for filters, an edge n-gram analyser for type-ahead, fuzzy matching for typos, and a synonyms file for Indian shorthand: `engg → engineering`, `clg → college`, `inter → intermediate → junior college`, `+2 → class 12`, `hyd → hyderabad`.
- Return only the fields a card needs (`_source` filtering), 20 results per page. Facet counts come from aggregations in the same query, so one round trip returns results and filter counts.
- **Sponsored results come from a separate query** and fill fixed, labelled slots. They never change the organic ranking.
- **Cache key = the normalised query:** lower-cased text, sorted filters, and location rounded to about 1 km. Many visitors running the same search cost one computation. Coalesce identical in-flight requests so a popular query never hits OpenSearch twice at once.
- **Autocomplete** answers from Redis (categories, "Schools in Kukatpally", areas, institution names). The browser waits 120 ms after the last keystroke, cancels outdated requests and remembers answers for the visit. Measured: 2 ms uncached, 0.4 ms cached on the server. Later: a dedicated suggestion index.
- **Queries become pages.** "cbse schools in kukatpally" is read as board + category + area and redirects to `/hyderabad/kukatpally/schools/cbse/`, but only when that page has results.
- **Search-demand analytics** (to find uncovered localities): log only the query, filters, city or area, and result count. No IP address, no device ID.

## 4. Cache layers

| Layer | Holds | Lifetime and invalidation |
| --- | --- | --- |
| Browser | JS and CSS (hash-named) | 1 year, `immutable` |
| CDN | Public HTML | Next's `s-maxage` (1 hour; 1 day for profiles) plus purge on change; `stale-while-revalidate` so no visitor waits for a rebuild |
| CDN | Image and video renditions | 1 year, `immutable` (a changed file gets a new name) |
| Next.js | Rendered pages and fetch results (ISR) | Revalidated by tag from the write worker |
| Redis | Snapshots, search results, suggestions, facet counts | Snapshots until changed; search results 2–10 minutes |
| MySQL | Source of truth | — |

Use `stale-while-revalidate` at every layer and single-flight requests in NestJS, so an expired popular key causes one rebuild rather than a stampede.

## 5. Images and video on S3

- **Two private buckets.** `uploads` keeps originals; `media` keeps the web sizes and is read only by CloudFront (Origin Access Control). Locally, SeaweedFS stands in for S3.
- **Upload:** the API signs a PUT URL that accepts only the declared type and exact size, and the browser sends the file straight to `uploads`, so the VPS never carries file bytes. Completing the upload queues a job (outbox `media.uploaded` → BullMQ `media` queue).
- **Worker (sharp):** checks the file's real format, auto-rotates, converts to sRGB, strips metadata (camera, GPS), and writes AVIF (quality 52) and WebP (quality 78) at fixed widths, never larger than the original: 256, 384, 640, 960, 1280, 1920 for photos and 96, 160, 240, 480 for logos. It stores the width, height, dominant colour and key in MySQL. A 36-megapixel photo is ready in about 2 seconds.
- **Names never change:** `img/<media id>.<width>.<avif|webp>`, where the id is a fresh ULID per upload, so every file is cached for a year (`immutable`) and a replaced photo simply gets new names. Removed files are deleted 10 minutes later, after pages that used them have refreshed.
- **Display:** a server-rendered `<picture>` (`apps/web/components/media.tsx`) lists the AVIF and WebP sizes with an accurate `sizes`, so the browser picks the smallest file that fits. It needs no client JavaScript and no Next.js image optimiser (`images.unoptimized`, so `/_next/image` cannot be used to make the VPS resize images). Width and height are always set, only the main image is `priority`, and the dominant colour shows while it loads. Listings without photos show a monogram.
- **Video:** served as uploaded (MP4 or WebM, up to 200 MB), with a poster frame taken by ffmpeg at 1 second. The player uses `preload="none"`, so only the poster loads until someone presses play. Transcoding to smaller renditions can come later if uploads are large.

## 6. Database

- Indexes match the queries: `(city_id, category_id, status)`, `(area_id, category_id, status)`, `(locality_id)`, a unique `slug`, and a spatial index on `location`.
- Hot reads go by primary key or unique slug only; lists come from search, then snapshots.
- Dashboard numbers come from hourly or daily roll-up tables, never `COUNT(*)` over large tables at request time.
- Size the connection pool to the CPU count, keep the slow-query log on (over 100 ms), and review `EXPLAIN` for every new hot query.
- A read replica can come later. Snapshots plus caching usually delay that need for a long time.

## 7. Network and server

- **Put a CDN in front of the Hostinger VPS.** Cloudflare is the simplest: Cache Rules can cache HTML and URL purges work on every plan. Choose the VPS location closest to your visitors (India, if your plan offers it).
- HTTP/2 and HTTP/3, Brotli compression and TLS at the edge; keep-alive connections from NGINX to Next.js to NestJS on the Docker network.
- **Links load on intent.** `IntentLink` prefetches a page when the visitor hovers, touches or focuses its link, not when it scrolls into view. Measured: a listing page triggers no background page loads at all; Next.js's default would prefetch every visible card.
- NestJS sends `Cache-Control` on public JSON and runs on the Fastify adapter. Both Next.js apps run as `output: "standalone"` servers behind NGINX (`Dockerfile`, `deploy/compose.yml`).
- **NGINX** (`deploy/nginx/`): `/api/revalidate/` answers 404 from outside (the API reaches the site over the Docker network, and the shared secret is the second lock); `/api/v1/suggest/` goes straight to the API; search and suggestions are rate-limited per address; the access log has no query strings, user agents or referrers, and addresses are cut to their network part.

## 8. Front-end budgets

- **JavaScript:** I first set a 90 KB gzipped budget. Measured on the production build, modern browsers download **139 KB gzipped**, all `async` and shared by every page:

  | Part | Gzipped |
  | --- | --- |
  | React DOM | 71 KB |
  | Next.js App Router runtime | 50 KB |
  | Turbopack runtime and small framework pieces | 7 KB |
  | Our code (search box, intent links, error screens) | 11 KB |

  The framework alone is about 128 KB, so 90 KB can't be met with Next.js 16 and React 19. The budget is now: **our own client code at most 25 KB gzipped**, nothing render-blocking, content fully in the HTML before any script runs. (A further 38 KB polyfill file is marked `nomodule`; only old browsers fetch it.) Getting under 90 KB would mean rendering public pages without React, for example with Astro and a small script for the search box.
- **No web font.** Text uses the device's own UI font (Roboto on Android, San Francisco on Apple, Segoe UI on Windows). Self-hosted Inter measured 133 KB on any page showing ₹, because the sign sits in its latin-ext file. No icon font (inline SVG), no UI kit.
- **No third-party scripts on public pages.** Google Search Console needs no script. For traffic numbers use cookieless self-hosted analytics (for example Umami) or server logs. This matches "we don't collect visitor information"; Google Analytics 4 would set cookies and collect identifiers.
- Maps appear as a "Show map" button that loads the map library on demand.

## 9. Admin panel

- Server-rendered pages that call the API on the server, so the browser gets finished HTML and never holds an API token. Changes go through server actions; the browser only uploads files itself, straight to S3.
- Lists page on the server with cursors (50 rows) and filter with a plain GET form, so a filtered view is a shareable URL.
- The dashboard's counts are single indexed queries; move them to roll-up tables if listings reach the hundreds of thousands.
- The photo manager checks back every 1.5 seconds only while the worker is making sizes, and stops when it is done.

## 10. Measure it

| Metric | Target |
| --- | --- |
| CDN cache hit ratio for HTML | over 90% |
| Time to first byte, cached page, India on 4G | under 200 ms |
| Largest Contentful Paint (75th percentile, mobile) | under 1.8 s |
| Interaction to Next Paint (75th percentile) | under 200 ms |
| Cumulative Layout Shift (75th percentile) | under 0.05 |
| Search API, 95th percentile on the server | under 150 ms (under 20 ms from cache) |
| Autocomplete, 95th percentile on the server | under 50 ms |

**Measured so far** (production build on a development Mac, so network and CPU are faster than a phone):

| Check | Result |
| --- | --- |
| HTML per page, gzipped | 6–16 KB |
| Time to first byte from the page cache | about 1 ms at the server, 13–32 ms in the browser |
| First and Largest Contentful Paint | 128–280 ms |
| Cumulative Layout Shift | 0 |
| Font files / third-party requests | 0 / 0 |
| API page payloads, uncached / cached | under 10 ms / about 1 ms |

- Run Lighthouse CI on every pull request with these budgets and fail the build when they are exceeded. Real-device numbers over 4G are still to be measured.
- Collect real-user Web Vitals anonymously (no IDs, no cookies) to our own endpoint, aggregated daily.
- Add `Server-Timing` headers in Next.js and NestJS, and keep dashboards for the Redis hit rate and slow queries.

## Build order

1. **Done in Phase 1:** snapshots, page endpoints, Redis caching with tags, the outbox worker, ISR with tag revalidation, the CDN purge hook (Cloudflare), search with MySQL FULLTEXT, and the public site.
2. **Done in Phase 2:** the S3 upload pipeline with AVIF and WebP sizes, video with posters, the admin panel, Docker images, NGINX, and the deploy guide for CloudFront and Cloudflare.
3. **Next:** the merchant panel, real-device measurements over 4G, and Lighthouse CI budgets.
4. **When listings and queries grow:** move search from MySQL to OpenSearch behind the same interface.
