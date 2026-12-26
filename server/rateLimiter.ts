import type { Request, Response, NextFunction } from 'express';

interface Bucket {
  timestamps: number[];
}

export function createRateLimiter(options: { windowMs: number; maxRequests: number; maxBuckets?: number }) {
  const buckets = new Map<string, Bucket>();
  const { windowMs, maxRequests, maxBuckets = 5000 } = options;

  // Periodic cleanup to avoid unbounded map growth
  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, bucket] of buckets.entries()) {
      const active = bucket.timestamps.filter((t) => t > cutoff);
      if (active.length === 0) {
        buckets.delete(key);
      } else {
        bucket.timestamps = active;
      }
    }
  }, Math.max(windowMs, 60_000));
  timer.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    const clientKey = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    const now = Date.now();
    const cutoff = now - windowMs;

    let bucket = buckets.get(clientKey);
    if (!bucket) {
      if (buckets.size >= maxBuckets) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) {
          buckets.delete(oldestKey);
        }
      }
      bucket = { timestamps: [] };
      buckets.set(clientKey, bucket);
    }

    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
    const remaining = Math.max(0, maxRequests - bucket.timestamps.length - 1);
    const oldestActive = bucket.timestamps[0] ?? now;
    const resetSeconds = Math.max(1, Math.ceil((oldestActive + windowMs - now) / 1000));

    res.setHeader('RateLimit-Limit', String(maxRequests));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (bucket.timestamps.length >= maxRequests) {
      res.setHeader('RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(resetSeconds));
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Too many requests in a short period. Please wait a moment and try again.',
      });
      return;
    }

    bucket.timestamps.push(now);
    res.setHeader('RateLimit-Remaining', String(remaining));
    next();
  };
}
