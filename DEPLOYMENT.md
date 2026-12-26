# LUMORA — Deployment & Architecture Guide

This document describes how to configure, build, deploy, and operate LUMORA in production while keeping private credentials strictly on the server.

## 1. Environment Variables

Configure these variables on the **server runtime** only (never expose private secrets with a `VITE_` prefix):

| Variable | Required | Purpose |
| --- | --- | --- |
| `TMDB_API_KEY` | Yes (for live catalogs) | TMDB v3 API key or v4 Read Access Token (JWT). Read exclusively by `server/tmdb.ts`. |
| `APP_URL` | Recommended | Public HTTPS origin of the deployed app. |
| `ALLOWED_DOMAIN` | Optional | Target custom hostname (e.g., punycode for `lumoré`). |
| `ALLOWED_ORIGINS` | Optional | Comma-separated additional approved browser origins permitted to call `/api/*`. |
| `PORT` | Optional | HTTP listening port (defaults to `3000`). |
| `NODE_ENV` | Production | Set to `production` to serve built static assets, enforce HTTPS origin rules, and apply strict Content-Security-Policy headers. |

> **Security note**: If any API key was ever committed to source control or placed in client-side code, rotate it immediately in your provider dashboard and store the new key exclusively as a server-side environment variable.

## 2. Production Build & Start

```bash
npm install
npm run lint
npm run build
NODE_ENV=production node server.ts
```

- **Note on Node.js TypeScript execution**: Node.js 22.6+ supports running `.ts` directly via type stripping, or use `npx tsx server.ts` on older Node versions.

## 3. Independent Frontend & Backend Deployment

LUMORA cleanly separates:
- **Frontend (`dist/`)**: Static React + Tailwind bundle built by `vite build`, deployable to any CDN or static host (Cloudflare Pages, Vercel, Netlify, Nginx).
- **Backend (`server.ts` + `server/`)**: Express proxy exposing `/api/*` for TMDB metadata, AniList/Jikan MyAnimeList ID resolution, rate limiting, origin checks, input validation, and TTL caching.

If hosting them on separate origins:
1. Deploy the Express backend to your Node.js host (Cloud Run, Fly.io, Railway, Render, VPS).
2. Configure reverse-proxy routing from `/api/*` on your primary HTTPS domain to the backend service, or explicitly list the frontend HTTPS origin in `ALLOWED_ORIGINS`.

## 4. Custom Domain & HTTPS Configuration

1. Point an `A` / `AAAA` or `CNAME` record for your verified hostname to your hosting edge/load balancer (for internationalized domains containing accented characters such as `lumoré`, use the ASCII **punycode** form).
2. Enable automatic HTTPS/TLS and force HTTP → HTTPS redirects.
3. Verify the `Content-Security-Policy` in `server.ts` allows `frame-src https://vidly.pro https://www.youtube-nocookie.com https://www.youtube.com` and `img-src 'self' data: https://image.tmdb.org`.

## 5. Backend Safeguards

- Server-only credential handling (`TMDB_API_KEY` validated at startup and never exposed in browser bundles or error responses).
- Strict HTTP method allowlist (`GET`, `HEAD`, `OPTIONS` only on `/api/*`), origin allowlist check, and cross-site request guards.
- Per-IP tiered rate limiting with standard `RateLimit-*` and `Retry-After` headers.
- Request validation/sanitization (numeric IDs, year bounds, genre/sort allowlists, and strict upstream path checks with redirect disabled).
- Request timeouts (`15s` route deadline, outbound upstream timeouts, and HTTP server keep-alive/header limits).
- `Cache-Control: no-store` on API responses and sanitized error handling (no stack traces or internal environment names sent to clients).

## 6. Storage & Observability

- The backend emits structured single-line JSON logs (`ts`, `level`, `service`, `event`, `path`, `status`) to `stdout` / `stderr` without logging secrets, authorization headers, or query API keys.
- LUMORA uses **guest localStorage persistence** (`lumora.v1.watchlist`, `lumora.v1.recent`, `lumora.v1.preferences`) — no server-side database is required.
- Users can export and clear their local library as JSON from the **Preferences** drawer anytime.
- Server-side TTL caches (`server/cache.ts`) are ephemeral and rebuild automatically on restart.
