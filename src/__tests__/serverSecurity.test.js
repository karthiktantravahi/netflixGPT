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

describe("Backend Security, Rate Limiting, CORS & Health Probes", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalCorsOrigins = process.env.CORS_ORIGINS;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (originalGeminiKey !== undefined) {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
    if (originalCorsOrigins !== undefined) {
      process.env.CORS_ORIGINS = originalCorsOrigins;
    } else {
      delete process.env.CORS_ORIGINS;
    }
  });

  it("GET /api/health returns liveness 200 with security headers and never exposes secrets", async () => {
    const res = await invokeApp("GET", "/api/health");
    expect(res.status).toBe(200);
    expect(res.json.status).toBe("ok");
    expect(typeof res.json.uptimeSeconds).toBe("number");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("x-powered-by")).toBeNull();
  });

  it("GET /api/ready checks configuration without leaking secret values", async () => {
    const unready = await invokeApp("GET", "/api/ready");
    expect(unready.status).toBe(503);
    expect(unready.json.status).toBe("not_ready");
    expect(unready.json.checks.geminiConfigured).toBe(false);

    process.env.GEMINI_API_KEY = "dummy-test-key";
    const ready = await invokeApp("GET", "/api/ready");
    expect(ready.status).toBe(200);
    expect(ready.json.status).toBe("ready");
    expect(ready.json.checks.geminiConfigured).toBe(true);
    expect(JSON.stringify(ready.json)).not.toContain("dummy-test-key");
  });

  it("rejects disallowed CORS origins with 403", async () => {
    const res = await invokeApp("GET", "/api/health", {
      headers: { Origin: "https://evil-attacker.example.com" },
    });
    expect(res.status).toBe(403);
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

  it("getAllowedOrigins parses comma-separated origins cleanly", () => {
    process.env.CORS_ORIGINS =
      "https://netflix-gpt-53bb2.web.app, https://netflix-gpt-53bb2.firebaseapp.com";
    expect(getAllowedOrigins()).toEqual([
      "https://netflix-gpt-53bb2.web.app",
      "https://netflix-gpt-53bb2.firebaseapp.com",
    ]);
  });
});
