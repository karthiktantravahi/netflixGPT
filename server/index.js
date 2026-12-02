import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import crypto from "node:crypto";
import aiRoutes from "./routes/ai.js";
import { getServerConfigStatus, validateServerEnv } from "./utils/env.js";
import {
  createRateLimiter,
  getAllowedOrigins,
  securityHeaders,
} from "./middleware/security.js";

dotenv.config();
validateServerEnv();

const app = express();
const PORT = process.env.PORT || 5000;
const API_RATE_LIMIT_WINDOW_MS =
  Number(process.env.API_RATE_LIMIT_WINDOW_MS) || 60_000;
const API_RATE_LIMIT_MAX = Number(process.env.API_RATE_LIMIT_MAX) || 120;

// Cloud Run runs behind a reverse proxy; trust X-Forwarded-For for accurate client IP
app.set("trust proxy", 1);
app.disable("x-powered-by");

// Security headers & request correlation ID
app.use(securityHeaders);
app.use((req, res, next) => {
  const requestId = req.headers["x-request-id"] || crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const start = Date.now();
  res.on("finish", () => {
    if (process.env.VITEST === "true") return;
    if (req.path === "/api/health" || req.path === "/api/ready") return;
    console.log(
      JSON.stringify({
        severity: res.statusCode >= 500 ? "ERROR" : "INFO",
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - start,
      })
    );
  });
  next();
});

// Multi-origin CORS allowlist (evaluated dynamically so production misconfiguration never falls back to localhost)
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server / curl / health probe requests without an Origin header
      if (!origin) {
        return callback(null, true);
      }

      const allowedOrigins = getAllowedOrigins();
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      const message =
        process.env.NODE_ENV === "production" && allowedOrigins.length === 0
          ? "Origin not allowed by CORS policy: production CORS_ORIGINS is not configured."
          : "Origin not allowed by CORS policy.";
      const corsError = new Error(message);
      corsError.status = 403;
      return callback(corsError);
    },
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
  })
);

// Tight request body limit
app.use(express.json({ limit: "64kb" }));

// Lightweight liveness check (never rate-limited, never checks third-party uptime)
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    service: "Netflix GPT API Server",
  });
});

// Readiness check validating all required runtime configuration without exposing secrets
app.get("/api/ready", (_req, res) => {
  const checks = getServerConfigStatus();
  const failedChecks = Object.entries(checks)
    .filter(([, ok]) => !ok)
    .map(([name]) => name);
  const isReady = failedChecks.length === 0;

  return res.status(isReady ? 200 : 503).json({
    status: isReady ? "ready" : "not_ready",
    checks,
    failedChecks,
    timestamp: new Date().toISOString(),
  });
});

// Global API rate limiter (instance-local; excludes health & readiness probes)
const globalApiLimiter = createRateLimiter({
  windowMs: API_RATE_LIMIT_WINDOW_MS,
  maxRequests: API_RATE_LIMIT_MAX,
  skip: (req) => req.path === "/api/health" || req.path === "/api/ready",
  message: "Too many API requests. Please slow down and try again.",
});
app.use("/api", globalApiLimiter);

// AI & Movie routes
app.use("/api/ai", aiRoutes);

// 404 handler for unknown API routes
app.use((req, res, next) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({
      error: "Not Found",
      message: `API route ${req.originalUrl} does not exist.`,
    });
  }
  next();
});

// Central Error Handler (sanitized in production)
app.use((err, req, res, _next) => {
  console.error("[SERVER/ERROR]", {
    requestId: req.requestId,
    message: err.message,
    stack: process.env.NODE_ENV === "production" ? undefined : err.stack,
  });

  const status = err.status || 500;
  const isProd = process.env.NODE_ENV === "production";

  res.status(status).json({
    error: err.name || "InternalServerError",
    message:
      isProd && status >= 500
        ? "An unexpected internal error occurred."
        : err.message || "An unexpected error occurred.",
    requestId: req.requestId,
  });
});

let server = null;
if (process.env.VITEST !== "true") {
  server = app.listen(PORT, () => {
    console.log(
      `[NETFLIX-GPT] Server running securely on http://localhost:${PORT}`
    );
  });

  const gracefulShutdown = (signal) => {
    console.log(`[NETFLIX-GPT] Received ${signal}, shutting down gracefully...`);
    if (server) {
      server.close(() => {
        console.log("[NETFLIX-GPT] HTTP server closed cleanly.");
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
}

export default app;
