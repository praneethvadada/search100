# search100: education discovery for India

A directory of schools, colleges, coaching centres and more, starting with Hyderabad. The team adds and checks every listing in an admin panel, and institution owners keep their own listings current on the owner site. Visitors search, compare and contact institutions directly: no sign-up, no tracking.

The product name isn't decided yet. The site shows a placeholder, **Chalk**, set by `NEXT_PUBLIC_SITE_NAME` in `apps/web/.env.local`.

| Part                        | Where                              | Stack                                                         |
| --------------------------- | ---------------------------------- | ------------------------------------------------------------- |
| Public site                 | `apps/web`                         | Next.js 16 (App Router, ISR), Tailwind CSS 4                  |
| Admin panel                 | `apps/admin`                       | Next.js 16; the browser never sees an API token               |
| Owner site                  | `apps/owner`                       | Next.js 16; institutions sign up and edit their listings      |
| API and background worker   | `apps/api`                         | NestJS 11 on Fastify, Prisma 6, MySQL 8, Redis, BullMQ, sharp |
| Shared types and cache tags | `packages/contracts`               | TypeScript types, one small JS module                         |
| Theme                       | `design/theme.css`                 | The white "Chalk" theme as Tailwind tokens                    |
| Production                  | `Dockerfile`, `deploy/`            | Docker images, compose file, NGINX, deploy and backup scripts |
| How data is fetched fast    | `docs/performance-architecture.md` | Design, measurements and budgets                              |
| How to deploy               | `docs/deploy.md`                   | S3 and CloudFront, Cloudflare, the VPS, backups               |

## Run it locally

You need Node 24 or later, pnpm 10 and Docker.

```bash
pnpm install
```

```bash
cp apps/api/.env.example apps/api/.env && cp apps/web/.env.example apps/web/.env.local && cp apps/admin/.env.example apps/admin/.env.local && cp apps/owner/.env.example apps/owner/.env.local
```

```bash
pnpm services:up && pnpm storage:setup
```

```bash
pnpm db:migrate && pnpm db:seed
```

```bash
pnpm dev
```

- Site: http://localhost:3100
- Admin panel: http://localhost:3200 (sign in with the seed admin below)
- Owner site: http://localhost:3300 (create an account on its sign-up page)
- API health: http://localhost:4100/v1/health

Docker runs MySQL on port 3307, Redis on 6380 and an S3-compatible store (SeaweedFS) on 9400, all on 127.0.0.1 only. `storage:setup` creates the two buckets and checks that the media bucket is readable and the uploads bucket is not.

In development the worker runs inside the API process. Video posters need `ffmpeg` (`brew install ffmpeg`); without it videos are published without a poster.

For street maps locally, cut and upload the Hyderabad tiles once, then set `NEXT_PUBLIC_MAP_TILES_URL=http://127.0.0.1:9400/search100-media/maps/hyderabad` in `apps/web/.env.local` and rebuild the site. Without it, "Show map" shows the pins on a plain grid.

```bash
pnpm maps:extract /tmp/map-tiles && pnpm maps:upload /tmp/map-tiles hyderabad
```

The seed loads Hyderabad's areas, the categories, boards and facilities, 70 **fictional sample listings**, and an admin account taken from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `apps/api/.env`. Sample listings use invalid phone numbers and `.example` websites, are flagged `isSample`, and never appear when `NODE_ENV=production`. Running the seed again restores them.

### Production mode on your machine

The web build pre-renders the home page and sitemap, so start the API first:

```bash
pnpm --filter @search100/api build && node apps/api/dist/main.js
```

```bash
pnpm --filter @search100/web build && pnpm --filter @search100/web start
```

```bash
pnpm --filter @search100/admin build && pnpm --filter @search100/admin start
```

In production mode the site refuses a refresh secret that contains `dev-only`. Put the same random value in `REVALIDATE_SECRET` in both `apps/api/.env` and `apps/web/.env.local`; this prints one:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Reset the database

```bash
pnpm db:reset
```

This drops all data. Prisma refuses to run it from an AI agent, so run it yourself.

## Checks

```bash
pnpm typecheck && pnpm test
```

## How a change reaches the site

1. An admin saves a listing. The API writes the change and an outbox row in one transaction.
2. The worker rebuilds the listing's snapshot, then refreshes only the affected pages: Redis, the Next.js page cache (`POST /api/revalidate/`), and the CDN when one is configured.
3. The next visitor gets the fresh page. Measured locally: 0.33 s from save to updated page, while pages in other areas stay cached.

Details: `docs/performance-architecture.md`.

## Photos and videos

1. In the admin panel someone picks files. The API checks type, size and the per-listing limit and returns a signed upload URL that accepts only that exact type and size.
2. The browser sends the file straight to the private uploads bucket, with a progress bar, then tells the API it is done.
3. The worker checks the file itself, then makes AVIF and WebP copies at fixed widths (never larger than the original), strips location and camera data, and writes them to the media bucket with year-long cache headers. Videos are copied as uploaded, with a poster frame when ffmpeg is installed.
4. The listing's pages refresh. A 36-megapixel photo takes about 2 seconds.

| Kind   | Per listing                  | Widths            |
| ------ | ---------------------------- | ----------------- |
| Logo   | 1 (a new one replaces it)    | 96, 160, 240, 480 |
| Cover  | 1 (a new one replaces it)    | 256 to 1920       |
| Photos | 30                           | 256 to 1920       |
| Videos | 5, MP4 or WebM, up to 200 MB | as uploaded       |

Photos may be JPEG, PNG, WebP or AVIF up to 25 MB. iPhone HEIC files get a message asking for JPEG (iPhones convert automatically when uploading from Safari). Removed files are deleted after 10 minutes, so pages cached just before the change still load.

## Public URLs

| Page                              | Example                                                 |
| --------------------------------- | ------------------------------------------------------- |
| City                              | `/hyderabad/`                                           |
| Area                              | `/hyderabad/kukatpally/`                                |
| Category, city-wide or in an area | `/hyderabad/schools/`, `/hyderabad/kukatpally/schools/` |
| Board filter, page 2              | `/hyderabad/kukatpally/schools/cbse/page-2/`            |
| Institution                       | `/institution/sunrise-high-school-kukatpally/`          |
| Search (not indexed)              | `/search/?q=jee+coaching+ameerpet`                      |

Searches that match a page exactly ("cbse schools in kukatpally") go straight to that page.

## Admin panel

| Page     | What it does                                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------------------------- |
| Overview | Counts, listings due a re-check, listings without photos, recent changes, and whether site updates are flowing       |
| Listings | Search by name, web address or phone; filter by status, verification, category and area                              |
| Listing  | Every field, photos and videos (upload, describe, reorder, remove), publish, verify, archive, and the change history |
| Requests | Owners asking to manage a listing (call the listing's number, then approve or turn down) and listings they sent in   |
| Owners   | Owner accounts and what they manage: reset passwords, switch accounts off, remove access to a listing               |
| Team     | Add people with a temporary password, change roles, switch accounts off, reset passwords                             |
| Account  | Change your password; every other device is signed out                                                               |

How it keeps sessions safe:

- Sign-in tokens live in httpOnly, `SameSite=Lax` cookies on the admin's own address (`__Host-` prefixed over HTTPS). Page JavaScript never sees them; the admin server calls the API for the browser.
- `apps/admin/proxy.ts` swaps the refresh token for new tokens a minute before the access token expires. Refresh tokens rotate; parallel requests within 15 seconds share one rotation, and replaying an old token later ends that whole session.
- Every page sends a Content-Security-Policy with a per-request nonce, `noindex` and `no-store`.
- Roles decide what each person can change: `super_admin`, `editor`, `verifier`, `seo_manager`, `viewer`. Switching someone off or changing their role signs them out at once.

The panel talks to the API's admin routes under `/v1/admin/` (listings, media, options, overview, requests, owners, team) and `/v1/auth/` (login, refresh, logout, me, password). The API is never exposed to browsers except for `/v1/suggest/`.

## Owner site

Institution owners sign up with an email address and password, then either find their institution and ask to manage it, or send in a new listing. Staff check both under _Requests_ by calling the number on the listing.

| What owners can change                                                                         | When                                                       |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Photos and videos, description, contacts, hours, fees, admissions, facilities, category details, courses | Any time; changes go live within seconds and show in the listing's history |
| Name, kind of institution, extra categories, address, boards, ownership                        | Only until the listing is first published; then staff change them |

Owners never see staff-only fields (web address, data source, map pin, verification). The owner site has its own cookies (`owner_*`), its own sign-in (`panel: "owner"`, so staff and owner accounts cannot cross over), and calls the API's `/v1/owner/` routes, which check on every request that the account manages the listing. Sign-ups are limited per address, and a hidden field catches simple bots.

## Deploying

See `docs/deploy.md`. In short: fill in `deploy/.env`, add the Cloudflare origin certificate, and run `deploy/deploy.sh` on the VPS. It builds the images and starts MySQL, Redis, migrations, the API, the worker, the public site, the admin panel, the owner site and NGINX in the right order.

## Privacy rules (keep these)

- No visitor accounts, cookies, forms or third-party scripts on the public site.
- The search log stores only the query, the city, area and category it matched, and the result count.
- "Near me" coordinates are rounded to about 1 km in the browser and never stored.
- Contact buttons link straight to the institution (phone, WhatsApp, maps, website).

## Not built yet

- The merchant panel (institutions editing their own listing, with review before it goes live).
- Video transcoding: videos are served as uploaded, so ask for web-ready MP4 (H.264) or WebM.
- OpenSearch, once listings and queries outgrow MySQL full-text search.
