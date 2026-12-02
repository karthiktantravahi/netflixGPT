import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getAiMovieRecommendations } from "../services/aiService";
import { auth } from "../utils/firebase";

describe("aiService 401 Forced Token-Refresh Retry", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    auth.currentUser = null;
  });

  it("performs exactly ONE forced token refresh on 401 and succeeds on retry", async () => {
    const getIdTokenMock = vi
      .fn()
      .mockResolvedValueOnce("stale-token")
      .mockResolvedValueOnce("fresh-token");

    auth.currentUser = {
      uid: "u-1",
      getIdToken: getIdTokenMock,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: "Token expired" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          movienames: ["Inception"],
          recommendations: [{ id: 27205, title: "Inception" }],
        }),
      });

    globalThis.fetch = fetchMock;

    const result = await getAiMovieRecommendations({ query: "mind-bending" });

    expect(result.movienames).toEqual(["Inception"]);
    expect(getIdTokenMock).toHaveBeenCalledTimes(2);
    expect(getIdTokenMock).toHaveBeenNthCalledWith(1);
    expect(getIdTokenMock).toHaveBeenNthCalledWith(2, true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe(
      "Bearer fresh-token"
    );
  });

  it("does NOT retry more than once if refreshed token also returns 401 and dispatches session-expired", async () => {
    const getIdTokenMock = vi
      .fn()
      .mockResolvedValueOnce("stale-token")
      .mockResolvedValueOnce("still-invalid-token");

    auth.currentUser = {
      uid: "u-1",
      getIdToken: getIdTokenMock,
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ message: "Token revoked" }),
    });
    globalThis.fetch = fetchMock;

    const expiredListener = vi.fn();
    window.addEventListener("netflixgpt:session-expired", expiredListener);

    await expect(
      getAiMovieRecommendations({ query: "sci-fi" })
    ).rejects.toMatchObject({
      status: 401,
      code: "auth/session-expired",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getIdTokenMock).toHaveBeenCalledTimes(2);
    expect(expiredListener).toHaveBeenCalledTimes(1);

    window.removeEventListener("netflixgpt:session-expired", expiredListener);
  });

  it("does NOT trigger forced token refresh for non-401 errors like 400 or 500", async () => {
    const getIdTokenMock = vi.fn().mockResolvedValue("valid-token");
    auth.currentUser = {
      uid: "u-1",
      getIdToken: getIdTokenMock,
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ message: "Internal Server Error" }),
    });
    globalThis.fetch = fetchMock;

    await expect(
      getAiMovieRecommendations({ query: "thriller" })
    ).rejects.toThrow("Internal Server Error");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getIdTokenMock).toHaveBeenCalledTimes(1);
  });
});
