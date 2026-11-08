import { auth } from "../utils/firebase";

/**
 * Request AI-powered movie recommendations from the secure backend.
 * Automatically attaches the user's Firebase ID token for authentication.
 *
 * @param {string} query - User search prompt
 * @param {string} language - User language preference
 * @returns {Promise<{movienames: string[], movieResults: Array, recommendations: Array}>}
 */
export async function getAiMovieRecommendations(query, language = "en") {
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
    body: JSON.stringify({ query, language }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || data.error || "Failed to fetch AI recommendations");
  }

  return data;
}

export default getAiMovieRecommendations;
