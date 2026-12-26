import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { validateServerEnv } from './server/env.ts';
import { createRateLimiter } from './server/rateLimiter.ts';
import { resolveMalId } from './server/jikan.ts';
import {
  TmdbNotConfiguredError,
  TmdbUpstreamError,
  discoverMedia,
  getCatalog,
  getGenres,
  getHomePayload,
  getMediaDetail,
  getSeasonEpisodes,
  isTmdbConfigured,
  searchMedia,
} from './server/tmdb.ts';
import type { MediaKind } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envConfig = validateServerEnv();
const { port: PORT, isProd: IS_PROD, allowedOrigins } = envConfig;

const ALLOWED_CATALOG_CATEGORIES: Record<'movies' | 'series' | 'anime', Set<string>> = {
  movies: new Set(['trending', 'popular', 'top_rated', 'upcoming']),
  series: new Set(['trending', 'popular', 'top_rated', 'airing']),
  anime: new Set(['popular', 'trending', 'top_rated', 'seasonal']),
};
const ALLOWED_SORTS = new Set(['popularity', 'rating', 'newest', 'title']);
const MAX_TMDB_ID = 999_999_999;

function logEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta: Record<string, string | number | boolean> = {}
) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    service: 'lumora-api',
    event,
    ...meta,
  };
  const serialized = JSON.stringify(entry);
  if (level === 'error') {
    console.error(serialized);
  } else {
    console.log(serialized);
  }
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function parsePositiveInt(raw: unknown, max = MAX_TMDB_ID): number | null {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0 || num > max) return null;
  return num;
}

function parseGenreParam(raw: unknown): string | undefined | null {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!/^\d{1,5}(,\d{1,5}){0,5}$/.test(trimmed)) return null;
  return trimmed;
}

function parseYearParam(raw: unknown): string | undefined | null {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!/^\d{4}$/.test(trimmed)) return null;
  const y = Number(trimmed);
  const maxYear = new Date().getFullYear() + 2;
  if (y < 1888 || y > maxYear) return null;
  return trimmed;
}

function parseKind(raw: unknown): MediaKind | null {
  if (raw === 'movie' || raw === 'tv' || raw === 'anime') return raw;
  return null;
}

function isSameHostOrigin(origin: string, req: Request): boolean {
  try {
    const parsedOrigin = new URL(origin);
    const forwardedHost = typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : '';
    const hostHeader = (forwardedHost || req.headers.host || '').trim();
    return Boolean(hostHeader && parsedOrigin.host.toLowerCase() === hostHeader.toLowerCase());
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  for (const warning of envConfig.warnings) {
    logEvent('warn', 'env_validation_warning', { detail: warning });
  }

  // Baseline security headers (X-Frame-Options omitted so AI Studio preview iframe works)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (IS_PROD) {
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com data:",
          "img-src 'self' data: https://image.tmdb.org",
          "frame-src https://vidly.pro https://www.youtube-nocookie.com https://www.youtube.com",
          "connect-src 'self'",
          "manifest-src 'self'",
          "worker-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
        ].join('; ')
      );
    }
    next();
  });

  // Strict CORS & Fetch-Site guard for /api/* (defense-in-depth, not authentication)
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Vary', 'Origin');

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (origin) {
      const originAllowed = allowedOrigins.has(origin) || isSameHostOrigin(origin, req);
      if (!originAllowed) {
        logEvent('warn', 'cors_origin_blocked', { path: req.path });
        res.status(403).json({
          code: 'ORIGIN_NOT_ALLOWED',
          message: 'Cross-origin request denied.',
        });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Accept');
      res.setHeader('Access-Control-Max-Age', '600');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD, OPTIONS');
      res.status(405).json({
        code: 'METHOD_NOT_ALLOWED',
        message: 'Only GET requests are supported on this endpoint.',
      });
      return;
    }

    // Block cross-site hotlinking when browsers supply Sec-Fetch-Site without an approved Origin
    const fetchSite = typeof req.headers['sec-fetch-site'] === 'string' ? req.headers['sec-fetch-site'] : '';
    if (fetchSite === 'cross-site' && (!origin || (!allowedOrigins.has(origin) && !isSameHostOrigin(origin, req)))) {
      logEvent('warn', 'cross_site_blocked', { path: req.path });
      res.status(403).json({
        code: 'FORBIDDEN_CROSS_SITE',
        message: 'Unauthorized cross-site API request.',
      });
      return;
    }

    next();
  });

  // Server request timeout guard (prevents hung sockets tying up capacity)
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const timer = setTimeout(() => {
      if (!res.headersSent) {
        logEvent('warn', 'request_timeout', { path: req.path });
        res.status(504).json({
          code: 'REQUEST_TIMEOUT',
          message: 'The request took too long to complete. Please try again.',
        });
      }
    }, 15_000);
    timer.unref?.();
    res.on('finish', () => clearTimeout(timer));
    res.on('close', () => clearTimeout(timer));
    next();
  });

  // Tiered rate limiters
  const apiLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 120 });
  const searchLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60 });
  const resolverLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30 });

  app.use('/api', apiLimiter);

  app.get('/api/status', (_req: Request, res: Response) => {
    res.json({
      tmdbConfigured: isTmdbConfigured(),
      animeResolverConfigured: true,
      environment: IS_PROD ? 'production' : 'development',
    });
  });

  app.get('/api/home', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getHomePayload();
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/genres/:mediaType', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mediaType = req.params.mediaType;
      if (mediaType !== 'movie' && mediaType !== 'tv') {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid media type. Expected movie or tv.' });
        return;
      }
      const genres = await getGenres(mediaType);
      res.json({ genres });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/catalog/:kind', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const kind = req.params.kind;
      if (kind !== 'movies' && kind !== 'series' && kind !== 'anime') {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid catalog kind.' });
        return;
      }

      const rawCategory = req.query.category === undefined ? 'popular' : sanitizeText(req.query.category, 24);
      if (!ALLOWED_CATALOG_CATEGORIES[kind].has(rawCategory)) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Unsupported catalog category.' });
        return;
      }

      const rawSort = req.query.sort === undefined ? 'popularity' : sanitizeText(req.query.sort, 24);
      if (!ALLOWED_SORTS.has(rawSort)) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Unsupported sort option.' });
        return;
      }

      const genre = parseGenreParam(req.query.genre);
      if (genre === null) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid genre filter.' });
        return;
      }

      const page = req.query.page === undefined ? 1 : parsePositiveInt(req.query.page, 500);
      if (page === null) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid page parameter.' });
        return;
      }

      const data = await getCatalog({ kind, category: rawCategory, genre, sort: rawSort, page });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/discover', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawType = req.query.type === undefined ? 'movie' : sanitizeText(req.query.type, 16);
      const typeParam = parseKind(rawType);
      if (!typeParam) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid discover type. Expected movie, tv, or anime.' });
        return;
      }

      const genre = parseGenreParam(req.query.genre);
      if (genre === null) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid genre filter.' });
        return;
      }

      const sort = req.query.sort === undefined ? 'popularity' : sanitizeText(req.query.sort, 24);
      if (!ALLOWED_SORTS.has(sort)) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Unsupported sort option.' });
        return;
      }

      const year = parseYearParam(req.query.year);
      if (year === null) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid release year filter.' });
        return;
      }

      let minRating: number | undefined;
      if (req.query.minRating !== undefined && req.query.minRating !== '') {
        if (typeof req.query.minRating !== 'string' || !/^\d{1,2}(\.\d)?$/.test(req.query.minRating.trim())) {
          res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid minimum rating filter.' });
          return;
        }
        const num = Number(req.query.minRating.trim());
        if (!Number.isFinite(num) || num < 0 || num > 10) {
          res.status(400).json({ code: 'INVALID_PARAM', message: 'Minimum rating must be between 0 and 10.' });
          return;
        }
        minRating = num;
      }

      const page = req.query.page === undefined ? 1 : parsePositiveInt(req.query.page, 500);
      if (page === null) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid page parameter.' });
        return;
      }

      const data = await discoverMedia({ type: typeParam, genre, sort, year, minRating, page });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/search', searchLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = sanitizeText(req.query.q, 120);
      const rawType = req.query.type === undefined ? 'all' : sanitizeText(req.query.type, 16);
      const type: 'all' | MediaKind | null =
        rawType === 'all' ? 'all' : parseKind(rawType);
      if (!type) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid search type filter.' });
        return;
      }

      let genre: string | undefined;
      if (req.query.genre !== undefined && req.query.genre !== '') {
        if (typeof req.query.genre !== 'string' || !/^\d{1,5}$/.test(req.query.genre.trim())) {
          res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid genre filter.' });
          return;
        }
        genre = req.query.genre.trim();
      }

      const page = req.query.page === undefined ? 1 : parsePositiveInt(req.query.page, 200);
      if (page === null) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid page parameter.' });
        return;
      }

      const data = await searchMedia({ query, type, genre, page });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/title/:kind/:tmdbId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const kind = parseKind(req.params.kind);
      const tmdbId = parsePositiveInt(req.params.tmdbId);
      if (!kind || !tmdbId) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid media kind or title identifier.' });
        return;
      }
      const data = await getMediaDetail(kind, tmdbId);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/tv/:tmdbId/season/:seasonNumber', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tmdbId = parsePositiveInt(req.params.tmdbId);
      const seasonNumber = parsePositiveInt(req.params.seasonNumber, 200);
      if (!tmdbId || !seasonNumber) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid series or season identifier.' });
        return;
      }
      const episodes = await getSeasonEpisodes(tmdbId, seasonNumber);
      res.json({ episodes });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/anime/resolve-mal', resolverLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      let tmdbId = 0;
      if (req.query.tmdbId !== undefined && req.query.tmdbId !== '') {
        const parsedId = parsePositiveInt(req.query.tmdbId);
        if (parsedId === null) {
          res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid title identifier.' });
          return;
        }
        tmdbId = parsedId;
      }

      const title = sanitizeText(req.query.title, 120);
      const originalTitle = sanitizeText(req.query.originalTitle, 120) || undefined;
      const year = parseYearParam(req.query.year);

      if (!title) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Anime title parameter is required.' });
        return;
      }
      if (year === null) {
        res.status(400).json({ code: 'INVALID_PARAM', message: 'Invalid year parameter.' });
        return;
      }

      const resolution = await resolveMalId({ tmdbId, title, originalTitle, year });
      res.json(resolution);
    } catch (err) {
      next(err);
    }
  });

  // Clean 404 for unknown API endpoints (including removed legacy routes)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ code: 'NOT_FOUND', message: 'API endpoint not found.' });
  });

  // Centralized error handler — never leaks stack traces or private credentials
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof TmdbNotConfiguredError) {
      res.status(503).json({
        code: err.code,
        message: 'Live metadata service is not configured on the server.',
      });
      return;
    }

    if (err instanceof TmdbUpstreamError) {
      logEvent('warn', 'upstream_metadata_error', { path: req.path, status: err.status });
      res.status(err.status).json({
        code: 'METADATA_UPSTREAM_ERROR',
        message: err.message,
      });
      return;
    }

    logEvent('error', 'unhandled_api_error', { path: req.path });
    res.status(500).json({
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const resolvedDist = distDir + path.sep;
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        index: false,
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          } else if (base === 'sw.js' || base === 'registerSW.js' || base === 'index.html' || base === 'offline.html') {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (base.startsWith('workbox-') && base.endsWith('.js')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (indexFile.startsWith(resolvedDist) && fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(500).send('Production build not found. Run npm run build.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    logEvent('info', 'server_started', {
      port: PORT,
      tmdbConfigured: envConfig.tmdbConfigured,
      corsOriginsCount: allowedOrigins.size,
      mode: IS_PROD ? 'production' : 'development',
    });
  });

  server.requestTimeout = 20_000;
  server.headersTimeout = 22_000;
  server.keepAliveTimeout = 65_000;
}

startServer().catch(() => {
  logEvent('error', 'server_boot_failed');
  process.exit(1);
});
