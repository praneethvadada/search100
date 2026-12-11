# Deploying to production

One VPS runs the site, with Cloudflare in front of it and Amazon S3 holding
photos and videos.

```
Visitors ──► Cloudflare (DNS, TLS, page cache) ──► VPS: NGINX ─┬─► web     (public site, Next.js)
                                                               ├─► admin   (admin panel, Next.js)
                                                               ├─► owner   (owner site, Next.js)
                                                               └─► api     (/api/v1/suggest/ only)
                                                                    api ◄── worker (page refreshes, photo sizes)
                                                                    MySQL · Redis (queue) · Redis (cache)

Visitors ──► media.example.com (CloudFront) ──► S3 media bucket (web sizes, private)
Admin and owner browsers ──► S3 uploads bucket (originals, private; signed uploads only)
```

Everything on the VPS runs from [deploy/compose.yml](../deploy/compose.yml), built
from the root [Dockerfile](../Dockerfile). Only NGINX listens on the network.

## 1. Amazon S3 and CloudFront

Use the **Asia Pacific (Hyderabad) `ap-south-2`** region. It is an opt-in region:
enable it first under _Account → AWS Regions_.

**Buckets.** Create two buckets in `ap-south-2`, for example `chalk-uploads` and
`chalk-media` (hyphens, not dots). For both: _Block all public access_ on, object
ownership _Bucket owner enforced_, default encryption SSE-S3.

- `chalk-uploads` keeps the originals people upload. Browsers send files to it
  directly with signed URLs, so it needs this CORS configuration (_Permissions →
  CORS_), with your admin and owner-site addresses:

  ```json
  [
    {
      "AllowedOrigins": ["https://admin.example.com", "https://business.example.com"],
      "AllowedMethods": ["PUT"],
      "AllowedHeaders": ["content-type"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3600
    }
  ]
  ```

  Add a lifecycle rule that moves objects to _Glacier Instant Retrieval_ after 30
  days: originals are only read again if web sizes ever need remaking.

- `chalk-media` holds the web sizes (`img/…`, `vid/…`). File names never change
  once written, so they are cached for a year.

**CloudFront.** Create a distribution with:

- Origin: the `chalk-media` bucket, _Origin access control_ (create one, sign
  requests). CloudFront offers the bucket policy to copy; apply it to the bucket.
- Viewer protocol: _Redirect HTTP to HTTPS_. Methods: GET, HEAD.
- Cache policy: _CachingOptimized_. HTTP/2 and HTTP/3 on.
- Price class: one that includes India (_North America, Europe, Asia, Middle East
  and Africa_).
- Alternate domain `media.example.com`, with an ACM certificate issued in
  **us-east-1** (CloudFront only uses certificates from there).

In Cloudflare DNS, point `media` at the distribution (`CNAME media → dxxxx.cloudfront.net`)
as **DNS only** (grey cloud): CloudFront is already the CDN for media.

**Access keys for the app.** Create an IAM user (for example `chalk-app`) with no
console access and only this policy, then create an access key for it:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "Files",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": ["arn:aws:s3:::chalk-uploads/*", "arn:aws:s3:::chalk-media/*"]
    },
    {
      "Sid": "TellMissingFilesFromRefusals",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": ["arn:aws:s3:::chalk-uploads", "arn:aws:s3:::chalk-media"]
    }
  ]
}
```

The key goes into `deploy/.env` as `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`.
Rotate it once a year.

### Street map

List pages and institution pages have a "Show map" button. The map is drawn from
OpenStreetMap street tiles kept in the media bucket, so no map company is involved and
visitors' browsers only talk to our CDN. Nothing downloads until someone taps the button.

1. Cut the tiles for the city from a Protomaps daily build (about 3,000 small files, 32 MB),
   fetch the 9 font files the street and area names use (Latin only: the map shows English
   names), and upload both to the media bucket: tiles to `maps/hyderabad/`, fonts to
   `maps/fonts/` (shared by every city). On the VPS, after the first deployment:

   ```bash
   docker compose -f deploy/compose.yml --profile tools run --rm tools \
     sh -c 'pnpm maps:extract /tmp/map-tiles && pnpm maps:upload /tmp/map-tiles hyderabad'
   ```

   It reads only the parts of the build it needs; if it stops, run it again. It can also
   be run from a laptop with the production S3 settings in `apps/api/.env`, where a
   stopped run picks up where it left off:

   ```bash
   pnpm maps:extract ./map-tiles && pnpm maps:upload ./map-tiles hyderabad
   ```

2. The map reads tiles and fonts with `fetch`, so CloudFront must send CORS headers: in the
   distribution's behaviour, set _Response headers policy_ to _CORS-With-Preflight_, or a
   custom policy allowing `GET` from `https://example.com`.
3. Set `MAP_TILES_URL=https://media.example.com/maps/hyderabad` in `deploy/.env` and
   rebuild the `web` image (the address is built into the page code).

Refresh the tiles every few months by repeating step 1. OpenStreetMap's licence
requires the "© OpenStreetMap" credit, which the map shows in its corner. Until step 3 is
done, the button shows the pins in their real positions on a plain grid.

## 2. Cloudflare

1. Add the domain. Create **proxied** (orange cloud) `A` records for `@`, `www`,
   `admin` and `business` (the owner site, `OWNER_DOMAIN`), pointing at the VPS.
2. _SSL/TLS_: mode **Full (strict)**, _Always use HTTPS_ on, minimum TLS 1.2.
3. _SSL/TLS → Origin Server → Create certificate_: RSA, hostnames `example.com`
   and `*.example.com`. Save the certificate as `deploy/certs/origin.pem` and the
   key as `deploy/certs/origin.key` on the server (`chmod 600`).
4. Turn **off** everything that injects scripts into pages, because the site
   promises no third-party scripts and sends a strict Content-Security-Policy on the
   admin panel: _Rocket Loader_, _Email Address Obfuscation_, _Browser Insights_,
   _Web Analytics_, _Zaraz_. The site collects nothing about visitors; keep it so.
5. _Caching → Cache Rules_:
   - `admin.example.com` and `business.example.com`: **Bypass cache**.
   - `example.com`, path not starting with `/api/`: **Eligible for cache**, edge TTL
     _Use cache-control header if present_. Pages say how long they may be kept
     (`s-maxage`), and the worker purges a page from Cloudflare as soon as a listing
     on it changes.
6. For those purges, create an API token with only _Zone → Cache Purge_ for this
   zone and set `CDN_PURGE_PROVIDER=cloudflare`, `CLOUDFLARE_ZONE_ID` and
   `CLOUDFLARE_API_TOKEN` in `deploy/.env`. The worker purges by URL and by path
   prefix; if your plan refuses prefix purges (the worker logs the error), set the
   edge TTL in the rule above to 10 minutes instead.
7. Optional, recommended: put **Cloudflare Access** (Zero Trust, free for small
   teams) in front of `admin.example.com`, so only your team's email addresses can
   reach the sign-in page at all. Do **not** put Access in front of
   `business.example.com`: institution owners sign up there themselves.

## 3. The VPS

A Hostinger KVM 2 (2 vCPU, 8 GB RAM) or larger, with Ubuntu 24.04.

```bash
# Docker Engine and the compose plugin: https://docs.docker.com/engine/install/ubuntu/
sudo adduser deploy && sudo usermod -aG docker deploy

# A swap file makes builds safer on small machines.
sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Firewall: SSH and web only. (Docker's published ports bypass ufw, which is why
# the compose file publishes only NGINX, and the API on 127.0.0.1.)
sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw enable
```

As the `deploy` user:

```bash
git clone <repository> /opt/search100 && cd /opt/search100
cp deploy/.env.example deploy/.env && chmod 600 deploy/.env
# Fill in deploy/.env. Make secrets with: openssl rand -hex 32
mkdir -p deploy/certs   # origin.pem and origin.key from Cloudflare, chmod 600
deploy/deploy.sh
```

`deploy.sh` builds the images and starts everything in order: MySQL and Redis,
migrations, the API and worker, then the public site (its build prerenders pages
from the running API), the admin panel, the owner site and NGINX.

**First deployment only:** load the reference data (city, areas, categories,
boards, roles) and create the first administrator from `SEED_ADMIN_EMAIL` and
`SEED_ADMIN_PASSWORD`. Sample listings are never loaded in production.

```bash
docker compose -f deploy/compose.yml run --rm tools pnpm db:seed
```

Then sign in at `https://admin.example.com`, change the password under _Account_,
and delete `SEED_ADMIN_PASSWORD` from `deploy/.env`.

**The owner site** (`https://business.example.com`) is where institutions sign up,
ask to manage their listing, send in new listings and keep photos, fees, hours and
contacts current. Staff check each request under _Requests_ in the admin panel by
calling the phone number already on the listing. There is no email service yet:
when an owner forgets their password, a verifier resets it under _Owners_ and reads
the temporary password to them by phone. Set `SUPPORT_EMAIL` in `deploy/.env` to
show an address owners can write to.

To check the S3 and CloudFront setup from the server (writes and removes a small
test file in each bucket):

```bash
docker compose -f deploy/compose.yml run --rm tools pnpm storage:setup
```

**Updates:** `git pull && deploy/deploy.sh`. Containers are replaced one at a
time; the site is unavailable for a few seconds at most.

## 4. Backups

The database is the only thing on the VPS worth keeping; photos and videos live
in S3. [deploy/backup.sh](../deploy/backup.sh) writes a compressed dump, keeps 14
days on the server, and copies each dump to S3 when `BACKUP_S3_URI` is set (needs
the AWS CLI on the host, with a key that may write only to the backup bucket):

```bash
crontab -e
30 2 * * * BACKUP_S3_URI=s3://chalk-backups/db /opt/search100/deploy/backup.sh >> /var/log/search100-backup.log 2>&1
```

Give the backup bucket a lifecycle rule that deletes dumps after 30 days, and try
a restore every few months (the command is at the top of `backup.sh`).

## 5. After each deployment

```bash
curl -sI https://example.com/ | grep -i -E 'HTTP/|cf-cache-status'     # 200, cached by Cloudflare
curl -s 'https://example.com/api/v1/suggest/?q=sch' | head -c 200      # suggestions JSON
curl -sI https://example.com/api/revalidate/ | head -1                 # 404: internal only
docker compose -f deploy/compose.yml ps                                # all healthy
docker compose -f deploy/compose.yml logs --tail 50 worker             # no repeated errors
```

Then sign in to the admin panel, upload a photo to a test listing, and check it
appears on the public page within a few seconds.

## Privacy

- NGINX logs keep the time, the visitor's network (last part of the address
  removed), the host, the method and path **without** the query string, the status
  and timings. No user agents, referrers or search terms.
- Rate limits use the visitor address in memory only.
- The public site sets no cookies and loads no third-party scripts; the admin
  panel's cookies are only its own sign-in cookies.
- Container logs rotate at 20 MB × 5 files per service.
