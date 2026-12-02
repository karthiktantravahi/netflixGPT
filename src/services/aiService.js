import { auth } from "../utils/firebase";

/**
 * Request AI-powered movie recommendations from the secure backend.
 * Supports structured mood combinations, filters, user personalization context, and refinements.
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

  const currentUser = auth.currentUser;
  let idToken = "";

  if (currentUser) {
    try {
      idToken = await currentUser.getIdToken();
    } catch (tokenError) {
      console.warn("[AUTH] Failed to get Firebase ID token:", tokenError);
    }
  }

  const response = await fetch("/api/ai/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({
      query,
      moods,
      filters,
      userContext,
      refinement,
      language,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || data.error || "Failed to fetch AI recommendations");
  }

  return data;
}

export default getAiMovieRecommendations;
