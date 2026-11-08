import { Router } from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { verifyFirebaseToken } from "../middleware/auth.js";

const router = Router();

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_KEY;
  if (!apiKey) return null;
  return new GoogleGenerativeAI(apiKey);
}

/**
 * Searches TMDB for a verified movie with fuzzy tolerance and release year matching.
 */
async function verifyAndFetchTmdbMovie(rec, tmdbKey) {
  if (!tmdbKey) {
    return {
      id: null,
      title: rec.title,
      release_date: rec.year ? `${rec.year}-01-01` : "",
      overview: rec.reason,
      poster_path: null,
      backdrop_path: null,
      vote_average: 0,
      aiReason: rec.reason,
      moodTags: rec.moodTags || [],
      matchExplanation: rec.matchExplanation || rec.reason,
      genre: rec.genre || "Cinema",
    };
  }

  try {
    const cleanTitle = encodeURIComponent(rec.title.trim());
    let url = `https://api.themoviedb.org/3/search/movie?query=${cleanTitle}&include_adult=false&language=en-US&page=1`;
    if (rec.year && String(rec.year).length === 4) {
      url += `&primary_release_year=${rec.year}`;
    }

    let response = await fetch(url, {
      method: "GET",
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${tmdbKey}`,
      },
    });

    let data = response.ok ? await response.json() : null;
    let movie = data?.results?.[0];

    // Fallback: If year-specific search had no results, search without year constraint
    if (!movie && rec.year) {
      const fallbackUrl = `https://api.themoviedb.org/3/search/movie?query=${cleanTitle}&include_adult=false&language=en-US&page=1`;
      const fallbackRes = await fetch(fallbackUrl, {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${tmdbKey}`,
        },
      });
      if (fallbackRes.ok) {
        const fallbackData = await fallbackRes.json();
        movie = fallbackData?.results?.[0];
      }
    }

    if (movie) {
      return {
        id: movie.id,
        title: movie.title || rec.title,
        original_title: movie.original_title,
        release_date: movie.release_date || (rec.year ? `${rec.year}-01-01` : ""),
        overview: movie.overview || rec.reason,
        poster_path: movie.poster_path,
        backdrop_path: movie.backdrop_path,
        vote_average: movie.vote_average || 0,
        genre_ids: movie.genre_ids || [],
        aiReason: rec.reason,
        moodTags: rec.moodTags || [],
        matchExplanation: rec.matchExplanation || rec.reason,
        genre: rec.genre || "Cinema",
        isVerified: true,
      };
    }

    // Unverified fallback
    return {
      id: null,
      title: rec.title,
      release_date: rec.year ? `${rec.year}-01-01` : "",
      overview: rec.reason,
      poster_path: null,
      backdrop_path: null,
      vote_average: 0,
      aiReason: rec.reason,
      moodTags: rec.moodTags || [],
      matchExplanation: rec.matchExplanation || rec.reason,
      genre: rec.genre || "Cinema",
      isVerified: false,
    };
  } catch (err) {
    console.error(`[TMDB/VERIFY] Error searching for "${rec.title}":`, err.message);
    return {
      id: null,
      title: rec.title,
      overview: rec.reason,
      aiReason: rec.reason,
      moodTags: rec.moodTags || [],
      matchExplanation: rec.matchExplanation || rec.reason,
      genre: rec.genre || "Cinema",
      isVerified: false,
    };
  }
}

/**
 * Validates and sanitizes raw JSON recommendation objects from Gemini.
 */
export function validateRecommendations(rawArray) {
  if (!Array.isArray(rawArray)) return [];

  return rawArray
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      title: String(item.title || "").trim(),
      year: item.year ? String(item.year).trim().slice(0, 4) : "",
      reason: String(item.reason || "Recommended based on your discovery query.").trim(),
      moodTags: Array.isArray(item.moodTags)
        ? item.moodTags.map((t) => String(t).trim()).filter(Boolean)
        : [],
      genre: String(item.genre || "Film").trim(),
      matchExplanation: String(
        item.matchExplanation || item.reason || "Matches your selected cinematic mood."
      ).trim(),
    }))
    .filter((item) => item.title.length > 0)
    .slice(0, 6);
}

/**
 * POST /api/ai/search
 * Enhanced with mood tags, genre constraints, plot twists, decade preferences & structured schema.
 */
router.post("/search", verifyFirebaseToken, async (req, res) => {
  try {
    const {
      query = "",
      moods = [],
      filters = {},
      language = "en",
    } = req.body;

    // Validate that at least a query or moods were supplied
    const hasQuery = typeof query === "string" && query.trim().length >= 2;
    const hasMoods = Array.isArray(moods) && moods.length > 0;

    if (!hasQuery && !hasMoods) {
      return res.status(400).json({
        error: "Validation Error",
        message: "Please enter a search prompt or select at least one mood.",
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

    // Build rich, context-aware prompt
    const promptParts = [];
    promptParts.push("Act as a world-class cinema curation engine and film critic.");

    if (hasQuery) {
      promptParts.push(`User's Core Request: "${query.trim()}".`);
    }

    if (hasMoods) {
      promptParts.push(`Target Moods/Atmosphere: ${moods.join(", ")}.`);
    }

    if (filters.plotTwist) {
      promptParts.push("Requirement: Must feature an unforgettable, clever plot twist or unexpected climax.");
    }

    if (filters.decade && filters.decade !== "all") {
      promptParts.push(`Decade / Era Preference: ${filters.decade}.`);
    }

    if (filters.runtime && filters.runtime !== "all") {
      promptParts.push(`Runtime Preference: ${filters.runtime}.`);
    }

    if (filters.excludeGenres && filters.excludeGenres.length > 0) {
      promptParts.push(`Do NOT recommend movies belonging to these genres: ${filters.excludeGenres.join(", ")}.`);
    }

    promptParts.push(`Preferred response language: ${language}.`);
    promptParts.push(`
Strict Instructions:
Recommend 5 to 6 distinct, exceptional movies matching this exact combination.
Output your response strictly as a JSON array of objects with this schema:
[
  {
    "title": "Exact Movie Title",
    "year": "Release Year (YYYY)",
    "genre": "Primary Genre",
    "reason": "1-2 sentence compelling reason highlighting why this fits the user's vibe",
    "moodTags": ["MoodTag1", "MoodTag2", "MoodTag3"],
    "matchExplanation": "1 sentence explaining why this matches their specific prompt and filters"
  }
]
Do not wrap in backticks or markdown if possible. Return ONLY valid JSON array.`);

    const fullPrompt = promptParts.join("\n");

    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      generationConfig: {
        temperature: 0.7,
        topP: 0.95,
        responseMimeType: "application/json",
      },
    });

    const response = await model.generateContent(fullPrompt);
    const text = response.response.text();

    let rawRecommendations = [];
    try {
      rawRecommendations = JSON.parse(text);
    } catch {
      // Fallback regex / markdown stripping
      const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();
      try {
        rawRecommendations = JSON.parse(cleaned);
      } catch {
        // Last-resort line extraction
        const lines = cleaned.split(/[\n,]+/).filter(Boolean).slice(0, 5);
        rawRecommendations = lines.map((name) => ({
          title: name.replace(/^\d+[\.\)]\s*/, "").replace(/[*_"]/g, "").trim(),
          reason: "Recommended based on your discovery query",
          moodTags: moods.length > 0 ? moods : ["Cinema"],
        }));
      }
    }

    const validatedRecs = validateRecommendations(rawRecommendations);
    const movienames = validatedRecs.map((r) => r.title);

    // Verify each title against TMDB
    const tmdbKey = process.env.TMDB_API_KEY || process.env.VITE_TMDB_KEY;
    const verifiedPromises = validatedRecs.map((rec) => verifyAndFetchTmdbMovie(rec, tmdbKey));
    const recommendations = await Promise.all(verifiedPromises);

    // Group for legacy MovieList format compatibility
    const movieResults = recommendations.map((m) => (m.id ? [m] : []));

    return res.status(200).json({
      success: true,
      query: query.trim(),
      moods,
      filters,
      movienames,
      recommendations,
      movieResults,
    });
  } catch (error) {
    console.error("[AI/DISCOVERY] Search error:", error);
    return res.status(500).json({
      error: "AI Discovery Error",
      message: error.message || "Failed to generate cinema recommendations.",
    });
  }
});

export default router;
