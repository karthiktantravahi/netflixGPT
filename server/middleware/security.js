/**
 * Security headers middleware for Express API responses.
 */
export function securityHeaders(_req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  if (process.env.NODE_ENV === "production") {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }
  next();
}

/**
 * Creates a configurable, instance-local sliding-window rate limiter.
 *
 * NOTE: This in-memory store is instance-local and is NOT synchronized across
 * multiple Google Cloud Run container instances. For globally coordinated
 * distributed limits at scale, back this with Cloud Memorystore (Redis) or
 * Google Cloud Armor.
 */
export function createRateLimiter({
  windowMs = 60_000,
  maxRequests = 20,
  keyGenerator = (req) => req.user?.uid || req.ip || "anonymous",
  skip = () => false,
  message = "Too many requests. Please wait before trying again.",
} = {}) {
  const hits = new Map();
  const MAX_TRACKED_KEYS = 10_000;

  // Periodically prune expired keys without keeping Node event loop alive
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, Math.max(windowMs, 30_000));
  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(req, res, next) {
    if (skip(req)) {
      return next();
    }

    const now = Date.now();
    const key = String(keyGenerator(req));
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      if (!entry && hits.size >= MAX_TRACKED_KEYS) {
        // Evict oldest key to bound memory usage
        const oldestKey = hits.keys().next().value;
        if (oldestKey !== undefined) hits.delete(oldestKey);
      }
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, maxRequests - entry.count);
    const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);

    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > maxRequests) {
      res.setHeader("Retry-After", String(Math.max(1, resetSeconds)));
      return res.status(429).json({
        error: "RateLimitExceeded",
        message,
        retryAfterSeconds: Math.max(1, resetSeconds),
      });
    }

    return next();
  };
}

/**
 * Parses comma-separated allowed CORS origins from environment variables.
 * Never falls back to localhost or wildcard origins in production.
 */
export function getAllowedOrigins() {
  const raw = process.env.CORS_ORIGINS || process.env.CLIENT_URL;

  if (!raw || !raw.trim()) {
    if (process.env.NODE_ENV === "production") {
      return [];
    }
    return ["http://localhost:3000", "http://127.0.0.1:3000"];
  }

  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter((origin) => Boolean(origin) && origin !== "*");
}
