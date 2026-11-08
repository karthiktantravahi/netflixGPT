import { Router } from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { verifyFirebaseToken } from "../middleware/auth.js";

const router = Router();

// Cache or instantiate Gemini client
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenerativeAI(apiKey);
}

/**
 * Helper to fetch TMDB movie results for a title
 */
async function fetchTmdbMovie(title, tmdbKey) {
  if (!tmdbKey) return [];
  try {
    const url = `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(
      title
    )}&include_adult=false&language=en-US&page=1`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${tmdbKey}`,
      },
    });
    if (!response.ok) return [];
    const data = await response.json();
    return data.results || [];
  } catch (err) {
    console.error(`[TMDB] Error searching for "${title}":`, err.message);
    return [];
  }
}

/**
 * POST /api/ai/search
 * Protected by Firebase Token Verification
 */
router.post("/search", verifyFirebaseToken, async (req, res) => {
  try {
    const { query, language = "en" } = req.body;

    // Strict input validation
    if (!query || typeof query !== "string") {
      return res.status(400).json({
        error: "Validation Error",
        message: "Search query is required and must be a string.",
      });
    }

    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 2 || trimmedQuery.length > 300) {
      return res.status(400).json({
        error: "Validation Error",
        message: "Search query must be between 2 and 300 characters.",
      });
    }

    const genAI = getGeminiClient();
    if (!genAI) {
      return res.status(503).json({
        error: "Configuration Error",
        message:
          "Gemini API is not configured on the server. Please set GEMINI_API_KEY in your .env file.",
      });
    }

    const prompt = `Act as an expert cinema recommendation engine.
The user wants movie recommendations for the following query: "${trimmedQuery}".
Language preference: ${language}.

Recommend exactly 5 distinct, high-quality movies that match this vibe, mood, or request.
Provide your response strictly as a JSON array of 5 objects with the following schema:
[
  {
    "title": "Movie Title",
    "year": "Release Year (e.g. 2010)",
    "reason": "1 concise sentence explaining why this fits the user's prompt"
  }
]
Do not include any introductory or concluding text. Output only valid JSON.`;

    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      generationConfig: {
        temperature: 0.7,
        topP: 0.95,
        responseMimeType: "application/json",
      },
    });

    const response = await model.generateContent(prompt);
    const text = response.response.text();

    let recommendations = [];
    try {
      recommendations = JSON.parse(text);
      if (!Array.isArray(recommendations)) {
        throw new Error("Response is not an array");
      }
    } catch (parseError) {
      // Fallback parser if JSON mode was altered or returns markdown
      console.warn("[AI/PARSE] JSON parse failed, attempting regex extraction", parseError.message);
      const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();
      try {
        recommendations = JSON.parse(cleaned);
      } catch {
        // Last-resort comma/line separation
        const lines = cleaned
          .split(/[\n,]+/)
          .map((item) => item.replace(/^\d+[\.\)]\s*/, "").replace(/[*_"]/g, "").trim())
          .filter((item) => item.length > 0)
          .slice(0, 5);

        recommendations = lines.map((name) => ({
          title: name,
          reason: "Recommended based on your query",
        }));
      }
    }

    // Extract sanitized movie titles
    const movienames = recommendations.map((rec) => rec.title.trim());

    // Resolve TMDB data via server proxy if TMDB_API_KEY is available
    const tmdbKey = process.env.TMDB_API_KEY || process.env.VITE_TMDB_KEY;
    let movieResults = [];

    if (tmdbKey) {
      const promises = movienames.map((title) => fetchTmdbMovie(title, tmdbKey));
      movieResults = await Promise.all(promises);
    }

    return res.status(200).json({
      success: true,
      query: trimmedQuery,
      movienames,
      recommendations,
      movieResults,
    });
  } catch (error) {
    console.error("[AI/SEARCH] Server error:", error);
    return res.status(500).json({
      error: "AI Recommendation Error",
      message: error.message || "Failed to generate movie recommendations.",
    });
  }
});

export default router;
