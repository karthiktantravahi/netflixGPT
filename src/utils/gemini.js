import { getAiMovieRecommendations } from "../services/aiService";

/**
 * Legacy compatibility wrapper:
 * Direct client-side Gemini API calls have been moved to the secure backend server (/api/ai/search)
 * to prevent exposing API keys in client-side bundles.
 */
export const searchAiMovies = getAiMovieRecommendations;

export default {
  searchAiMovies,
};
