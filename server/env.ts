export interface ServerEnvConfig {
  port: number;
  isProd: boolean;
  tmdbConfigured: boolean;
  allowedOrigins: Set<string>;
  warnings: string[];
}

function normalizeOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.pathname !== '/' && parsed.pathname !== '') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Validates server-side environment variables at startup without ever logging secret values.
 */
export function validateServerEnv(): ServerEnvConfig {
  const warnings: string[] = [];
  const isProd = process.env.NODE_ENV === 'production';

  const rawPort = process.env.PORT?.trim();
  let port = 3000;
  if (rawPort) {
    const parsed = Number(rawPort);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535) {
      port = parsed;
    } else {
      warnings.push('PORT is invalid; falling back to 3000.');
    }
  }

  const rawTmdb = (process.env.TMDB_API_KEY || '').trim();
  const tmdbConfigured = rawTmdb.length >= 16;
  if (!rawTmdb) {
    warnings.push('TMDB metadata key is not configured on the server.');
  } else if (rawTmdb.length < 16) {
    warnings.push('TMDB metadata key format appears too short; verify server secret configuration.');
  }

  const allowedOrigins = new Set<string>();

  if (!isProd) {
    allowedOrigins.add('http://localhost:3000');
    allowedOrigins.add('http://127.0.0.1:3000');
    if (port !== 3000) {
      allowedOrigins.add(`http://localhost:${port}`);
      allowedOrigins.add(`http://127.0.0.1:${port}`);
    }
  }

  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl) {
    const normalized = normalizeOrigin(appUrl);
    if (normalized) {
      allowedOrigins.add(normalized);
    } else {
      warnings.push('APP_URL is not a valid HTTP(S) origin and was ignored.');
    }
  }

  const allowedDomain = (process.env.ALLOWED_DOMAIN || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (allowedDomain) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(allowedDomain)) {
      allowedOrigins.add(`https://${allowedDomain}`);
      if (!allowedDomain.startsWith('www.')) {
        allowedOrigins.add(`https://www.${allowedDomain}`);
      }
    } else {
      warnings.push('ALLOWED_DOMAIN format is invalid and was ignored.');
    }
  }

  const extraOrigins = (process.env.ALLOWED_ORIGINS || '').trim();
  if (extraOrigins) {
    for (const candidate of extraOrigins.split(',')) {
      if (!candidate.trim()) continue;
      const normalized = normalizeOrigin(candidate);
      if (normalized && (!isProd || normalized.startsWith('https://'))) {
        allowedOrigins.add(normalized);
      } else {
        warnings.push('An entry in ALLOWED_ORIGINS was rejected (must be a valid HTTPS origin in production).');
      }
    }
  }

  return {
    port,
    isProd,
    tmdbConfigured,
    allowedOrigins,
    warnings,
  };
}
