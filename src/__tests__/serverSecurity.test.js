import { describe, it, expect, beforeEach, afterEach } from "vitest";
import http from "node:http";
import app from "../../server/index.js";
import {
  createRateLimiter,
  getAllowedOrigins,
} from "../../server/middleware/security.js";
import { validateSearchRequestBody } from "../../server/routes/ai.js";

function invokeApp(method, path, { headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", async () => {
      try {
        const { port } = server.address();
        const res = await fetch(`http://127.0.0.1:${port}${path}`, {
          method,
          headers: {
            ...(body ? { "Content-Type": "application/json" } : {}),
            ...headers,
          },
          body: body ? JSON.stringify(body) : undefined,
        });
        const text = await res.text();
        let json = null;
        try {
          json = JSON.parse(text);
        } catch {
          json = text;
        }
        resolve({ status: res.status, headers: res.headers, json });
      } catch (err) {
        reject(err);
      } finally {
        server.close();
      }
    });
  });
}

const TRACKED_ENV_KEYS = [
  "NODE_ENV",
  "GEMINI_API_KEY",
  "VITE_GEMINI_KEY",
  "TMDB_API_KEY",
  "VITE_TMDB_KEY",
  "FIREBASE_SERVICE_ACCOUNT_KEY",
  "FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_PROJECT_ID",
  "CORS_ORIGINS",
  "CLIENT_URL",
];

function setValidBackendEnv() {
  process.env.GEMINI_API_KEY = "dummy-gemini-key";
  process.env.TMDB_API_KEY = "dummy-tmdb-key";
  process.env.FIREBASE_SERVICE_ACCOUNT_KEY = '{"project_id":"demo-project"}';
  process.env.FIREBASE_PROJECT_ID = "demo-project";
}

describe("Backend Security, Rate Limiting, CORS & Health Probes", () => {
  let savedEnv = {};

  beforeEach(() => {
    savedEnv = {};
    for (const key of TRACKED_ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of TRACKED_ENV_KEYS) {
      if (savedEnv[key] !== undefined) {
        process.env[key] = savedEnv[key];
      } else {
        delete process.env[key];
      }
    }
  });

  it("GET /api/health returns liveness 200 independently of readiness configuration", async () => {
    const readyRes = await invokeApp("GET", "/api/ready");
    expect(readyRes.status).toBe(503);

    const res = await invokeApp("GET", "/api/health");
    expect(res.status).toBe(200);
    expect(res.json.status).toBe("ok");
    expect(typeof res.json.uptimeSeconds).toBe("number");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("x-powered-by")).toBeNull();
  });

  it("GET /api/ready returns 200 only when all required dependencies are configured without leaking secrets", async () => {
    setValidBackendEnv();

    const ready = await invokeApp("GET", "/api/ready");
    expect(ready.status).toBe(200);
    expect(ready.json.status).toBe("ready");
    expect(ready.json.checks).toEqual({
      geminiConfigured: true,
      tmdbConfigured: true,
      firebaseAdminConfigured: true,
      firebaseProjectConfigured: true,
    });
    expect(ready.json.failedChecks).toEqual([]);
    const serialized = JSON.stringify(ready.json);
    expect(serialized).not.toContain("dummy-gemini-key");
    expect(serialized).not.toContain("dummy-tmdb-key");
    expect(serialized).not.toContain("demo-project");
  });

  it.each([
    ["GEMINI_API_KEY", "geminiConfigured"],
    ["TMDB_API_KEY", "tmdbConfigured"],
    ["FIREBASE_SERVICE_ACCOUNT_KEY", "firebaseAdminConfigured"],
    ["FIREBASE_PROJECT_ID", "firebaseProjectConfigured"],
  ])(
    "GET /api/ready returns 503 and flags %s when missing",
    async (envKey, expectedCheckKey) => {
      setValidBackendEnv();
      delete process.env[envKey];

      const res = await invokeApp("GET", "/api/ready");
      expect(res.status).toBe(503);
      expect(res.json.status).toBe("not_ready");
      expect(res.json.checks[expectedCheckKey]).toBe(false);
      expect(res.json.failedChecks).toContain(expectedCheckKey);
    }
  );

  it("POST /api/ai/search still rejects unauthenticated requests with 401 when backend configuration is valid", async () => {
    setValidBackendEnv();

    const res = await invokeApp("POST", "/api/ai/search", {
      body: { query: "Inception" },
    });
    expect(res.status).toBe(401);
    expect(res.json.error).toBe("Unauthorized");
  });

  it("CORS accepts localhost in development, rejects untrusted origins, and blocks missing CORS_ORIGINS in production", async () => {
    const devRes = await invokeApp("GET", "/api/health", {
      headers: { Origin: "http://localhost:3000" },
    });
    expect(devRes.status).toBe(200);
    expect(devRes.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:3000"
    );

    const evilRes = await invokeApp("GET", "/api/health", {
      headers: { Origin: "https://evil-attacker.example.com" },
    });
    expect(evilRes.status).toBe(403);

    process.env.NODE_ENV = "production";
    const prodMissingCors = await invokeApp("GET", "/api/health", {
      headers: { Origin: "http://localhost:3000" },
    });
    expect(prodMissingCors.status).toBe(403);
    expect(prodMissingCors.json.message).toMatch(/CORS_ORIGINS/i);

    process.env.CORS_ORIGINS =
      "https://app.example.com/, *, https://preview.example.com";
    const prodAllowed = await invokeApp("GET", "/api/health", {
      headers: { Origin: "https://app.example.com" },
    });
    expect(prodAllowed.status).toBe(200);
    expect(prodAllowed.headers.get("access-control-allow-origin")).toBe(
      "https://app.example.com"
    );

    const prodUntrusted = await invokeApp("GET", "/api/health", {
      headers: { Origin: "https://untrusted.example.com" },
    });
    expect(prodUntrusted.status).toBe(403);
  });

  it("createRateLimiter enforces per-user limits, sets headers, and skips health checks", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
      skip: (req) => req.path === "/api/health",
    });

    const makeRes = () => {
      const headers = {};
      return {
        headers,
        statusCode: 200,
        body: null,
        setHeader(k, v) {
          headers[k] = v;
        },
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(payload) {
          this.body = payload;
          return this;
        },
      };
    };

    const next = () => "next";
    const reqUser1 = { user: { uid: "u-1" }, path: "/api/ai/search", ip: "1.1.1.1" };

    expect(limiter(reqUser1, makeRes(), next)).toBe("next");
    expect(limiter(reqUser1, makeRes(), next)).toBe("next");

    const blockedRes = makeRes();
    limiter(reqUser1, blockedRes, next);
    expect(blockedRes.statusCode).toBe(429);
    expect(blockedRes.body.error).toBe("RateLimitExceeded");
    expect(blockedRes.headers["Retry-After"]).toBeDefined();

    // Skipped route is never blocked
    const healthReq = { user: { uid: "u-1" }, path: "/api/health", ip: "1.1.1.1" };
    expect(limiter(healthReq, makeRes(), next)).toBe("next");
  });

  it("validateSearchRequestBody enforces strict input size and array bounds", () => {
    expect(validateSearchRequestBody({ query: "a".repeat(401) }).error).toMatch(
      /400 characters/i
    );
    expect(
      validateSearchRequestBody({ query: "sci-fi", refinement: "r".repeat(201) })
        .error
    ).toMatch(/200 characters/i);
    expect(
      validateSearchRequestBody({
        moods: Array.from({ length: 11 }, (_, i) => `Mood-${i}`),
      }).error
    ).toMatch(/at most 10/i);
    expect(
      validateSearchRequestBody({
        query: "thriller",
        filters: {
          excludeGenres: Array.from({ length: 16 }, (_, i) => `G-${i}`),
        },
      }).error
    ).toMatch(/15 items/i);

    const valid = validateSearchRequestBody({
      query: "  Mind-bending sci-fi  ",
      moods: ["Mind-Bending"],
    });
    expect(valid.valid).toBe(true);
    expect(valid.sanitized.query).toBe("Mind-bending sci-fi");
  });

  it("getAllowedOrigins parses comma-separated origins, ignores wildcards, and never falls back to localhost in production", () => {
    expect(getAllowedOrigins()).toEqual([
      "http://localhost:3000",
      "http://127.0.0.1:3000",
    ]);

    process.env.NODE_ENV = "production";
    expect(getAllowedOrigins()).toEqual([]);

    process.env.CORS_ORIGINS =
      "https://netflix-gpt-53bb2.web.app/, *, https://netflix-gpt-53bb2.firebaseapp.com";
    expect(getAllowedOrigins()).toEqual([
      "https://netflix-gpt-53bb2.web.app",
      "https://netflix-gpt-53bb2.firebaseapp.com",
    ]);
  });
});
