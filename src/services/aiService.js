import { auth } from "../utils/firebase";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function postAiSearchRequest(payload, idToken) {
  const response = await fetch(`${API_BASE_URL}/api/ai/search`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  return { response, data };
}

/**
 * Request AI-powered movie recommendations from the secure backend.
 * Implements exactly one forced token-refresh retry for eligible 401 responses.
 *
 * @param {Object|string} params - Search configuration or raw query string
 * @param {string} [legacyLang="en"] - Fallback language if first argument is string
 * @returns {Promise<{movienames: string[], recommendations: Array, movieResults: Array}>}
 */
export async function getAiMovieRecommendations(params, legacyLang = "en") {
  let query = "";
  let moods = [];
  let filters = {};
  let userContext = null;
  let refinement = "";
  let language = legacyLang;

  if (typeof params === "string") {
    query = params;
  } else if (params && typeof params === "object") {
    query = params.query || "";
    moods = params.moods || [];
    filters = params.filters || {};
    userContext = params.userContext || null;
    refinement = params.refinement || "";
    language = params.language || "en";
  }

  const payload = {
    query,
    moods,
    filters,
    userContext,
    refinement,
    language,
  };

  const currentUser = auth.currentUser;
  let idToken = "";

  if (currentUser) {
    try {
      idToken = await currentUser.getIdToken();
    } catch (tokenError) {
      console.warn("[AUTH] Failed to get Firebase ID token:", tokenError);
    }
  }

  let { response, data } = await postAiSearchRequest(payload, idToken);

  // Eligible 401 retry: perform at most ONE forced token refresh when a user session exists
  if (response.status === 401 && currentUser) {
    try {
      const refreshedToken = await currentUser.getIdToken(true);
      ({ response, data } = await postAiSearchRequest(payload, refreshedToken));
    } catch (refreshError) {
      console.error("[AUTH] Forced token refresh failed:", refreshError);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("netflixgpt:session-expired"));
      }
      const sessionErr = new Error("Your session has expired. Please sign in again.");
      sessionErr.status = 401;
      sessionErr.code = "auth/session-expired";
      throw sessionErr;
    }

    if (response.status === 401) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("netflixgpt:session-expired"));
      }
      const sessionErr = new Error(
        data.message || "Your session has expired. Please sign in again."
      );
      sessionErr.status = 401;
      sessionErr.code = "auth/session-expired";
      throw sessionErr;
    }
  }

  if (!response.ok) {
    const err = new Error(
      data.message || data.error || "Failed to fetch AI recommendations"
    );
    err.status = response.status;
    throw err;
  }

  return data;
}

export default getAiMovieRecommendations;
