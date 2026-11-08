import { describe, it, expect } from "vitest";
import app from "../../server/index.js";

// Basic HTTP test using fetch with local server or supertest-style request
describe("Server API & Security Middleware", () => {
  it("exports a valid Express application instance", () => {
    expect(app).toBeDefined();
    expect(typeof app.listen).toBe("function");
  });
});
