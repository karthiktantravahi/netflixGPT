import { Router } from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { verifyFirebaseToken } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/security.js";

const router = Router();

const TMDB_TIMEOUT_MS = Number(process.env.TMDB_TIMEOUT_MS) || 8000;
const AI_RATE_LIMIT_WINDOW_MS =
  Number(process.env.AI_RATE_LIMIT_WINDOW_MS) || 60_000;
const AI_RATE_LIMIT_MAX = Number(process.env.AI_RATE_LIMIT_MAX) || 20;

export const aiRateLimiter = createRateLimiter({
  windowMs: AI_RATE_LIMIT_WINDOW_MS,
  maxRequests: AI_RATE_LIMIT_MAX,
  keyGenerator: (req) =>
    req.user?.uid ? `uid:${req.user.uid}` : `ip:${req.ip || "unknown"}`,
  message:
    "AI discovery rate limit exceeded. Please wait a moment before requesting more recommendations.",
});

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_KEY;
  if (!apiKey) return null;
  return new GoogleGenerativeAI(apiKey);
}

/**
 * Searches TMDB for a verified movie with timeout, fuzzy tolerance, and release year matching.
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
      aiYear: rec.year || "",
      moodTags: rec.moodTags || [],
      matchExplanation: rec.matchExplanation || rec.reason,
      genre: rec.genre || "Cinema",
      isVerified: false,
    };
  }

  try {
    const cleanTitle = encodeURIComponent(rec.title.trim());
    let url = `https://api.themoviedb.org/3/search/movie?query=${cleanTitle}&include_adult=false&language=en-US&page=1`;
    if (rec.year && String(rec.year).length === 4) {
      url += `&primary_release_year=${rec.year}`;
    }

    const response = await fetch(url, {
      method: "GET",
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${tmdbKey}`,
      },
      signal: AbortSignal.timeout(TMDB_TIMEOUT_MS),
    });

    const data = response.ok ? await response.json() : null;
    let movie = data?.results?.[0];

    // Fallback: If year-specific search had no results, search without year constraint
    if (!movie && rec.year) {
      const fallbackUrl = `https://api.themoviedb.org/3/search/movie?query=${cleanTitle}&include_adult=false&language=en-US&page=1`;
      const fallbackRes = await fetch(fallbackUrl, {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${tmdbKey}`,
        },
        signal: AbortSignal.timeout(TMDB_TIMEOUT_MS),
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
        release_date:
          movie.release_date || (rec.year ? `${rec.year}-01-01` : ""),
        overview: movie.overview || rec.reason,
        poster_path: movie.poster_path,
        backdrop_path: movie.backdrop_path,
        vote_average: movie.vote_average || 0,
        genre_ids: movie.genre_ids || [],
        aiReason: rec.reason,
        aiYear: rec.year || "",
        moodTags: rec.moodTags || [],
        matchExplanation: rec.matchExplanation || rec.reason,
        genre: rec.genre || "Cinema",
        isVerified: true,
      };
    }

    return {
      id: null,
      title: rec.title,
      release_date: rec.year ? `${rec.year}-01-01` : "",
      overview: rec.reason,
      poster_path: null,
      backdrop_path: null,
      vote_average: 0,
      aiReason: rec.reason,
      aiYear: rec.year || "",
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
      aiYear: rec.year || "",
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
      reason: String(
        item.reason || "Recommended based on your discovery query."
      ).trim(),
      moodTags: Array.isArray(item.moodTags)
        ? item.moodTags.map((t) => String(t).trim()).filter(Boolean)
        : [],
      genre: String(item.genre || "Film").trim(),
      matchExplanation: String(
        item.matchExplanation ||
          item.reason ||
          "Matches your selected cinematic mood."
      ).trim(),
    }))
    .filter((item) => item.title.length > 0)
    .slice(0, 6);
}

/**
 * Validates incoming AI search request payload bounds to prevent prompt-stuffing & abuse.
 */
export function validateSearchRequestBody(body = {}) {
  const {
    query = "",
    moods = [],
    filters = {},
    userContext = null,
    refinement = "",
    language = "en",
  } = body || {};

  if (typeof query !== "string") {
    return { error: "Search query must be a string." };
  }
  const trimmedQuery = query.trim();
  if (trimmedQuery.length > 400) {
    return { error: "Search query must be 400 characters or fewer." };
  }

  if (typeof refinement !== "string" || refinement.trim().length > 200) {
    return { error: "Refinement directive must be a string up to 200 characters." };
  }

  if (!Array.isArray(moods) || moods.length > 10) {
    return { error: "Moods must be an array of at most 10 items." };
  }

  if (typeof language !== "string" || language.trim().length > 20) {
    return { error: "Language preference must be a valid short identifier." };
  }

  if (
    filters &&
    typeof filters === "object" &&
    Array.isArray(filters.excludeGenres) &&
    filters.excludeGenres.length > 15
  ) {
    return { error: "Excluded genres cannot exceed 15 items." };
  }

  const hasQuery = trimmedQuery.length >= 2;
  const hasMoods = moods.length > 0;
  const hasUserContext =
    userContext &&
    typeof userContext === "object" &&
    ((Array.isArray(userContext.favoriteGenres) &&
      userContext.favoriteGenres.length > 0) ||
      (Array.isArray(userContext.preferredMoods) &&
        userContext.preferredMoods.length > 0) ||
      (Array.isArray(userContext.likedTitles) &&
        userContext.likedTitles.length > 0));

  if (!hasQuery && !hasMoods && !hasUserContext) {
    return {
      error:
        "Please enter a search prompt, select a mood, or configure profile preferences.",
    };
  }

  return {
    valid: true,
    sanitized: {
      query: trimmedQuery,
      moods: moods.map((m) => String(m).trim().slice(0, 50)).filter(Boolean),
      filters: filters && typeof filters === "object" ? filters : {},
      userContext:
        userContext && typeof userContext === "object" ? userContext : null,
      refinement: refinement.trim(),
      language: language.trim() || "en",
      hasUserContext: Boolean(hasUserContext),
    },
  };
}

/**
 * Builds a structured, personalized prompt combining query, moods, filters,
 * refinement directives, and saved user taste context.
 */
export function buildDiscoveryPrompt({
  query = "",
  moods = [],
  filters = {},
  userContext = null,
  refinement = "",
  language = "en",
}) {
  const promptParts = [];
  promptParts.push(
    "Act as a world-class cinema curation engine and film critic."
  );

  if (query && query.trim().length > 0) {
    promptParts.push(`User's Core Request: "${query.trim()}".`);
  }

  if (Array.isArray(moods) && moods.length > 0) {
    promptParts.push(`Target Moods/Atmosphere: ${moods.join(", ")}.`);
  }

  if (
    refinement &&
    typeof refinement === "string" &&
    refinement.trim().length > 0
  ) {
    promptParts.push(
      `Refinement Directive: Adjust selections specifically for: "${refinement.trim()}".`
    );
  }

  if (userContext && typeof userContext === "object") {
    if (
      Array.isArray(userContext.favoriteGenres) &&
      userContext.favoriteGenres.length > 0
    ) {
      promptParts.push(
        `User's Favorite Genres (prioritize subtly when fitting): ${userContext.favoriteGenres
          .slice(0, 10)
          .join(", ")}.`
      );
    }
    if (
      Array.isArray(userContext.preferredMoods) &&
      userContext.preferredMoods.length > 0
    ) {
      promptParts.push(
        `User's Usual Preferred Moods: ${userContext.preferredMoods
          .slice(0, 10)
          .join(", ")}.`
      );
    }
    if (
      Array.isArray(userContext.likedTitles) &&
      userContext.likedTitles.length > 0
    ) {
      promptParts.push(
        `Movies the user already loves (use as a taste signal, do NOT recommend these exact movies again): ${userContext.likedTitles
          .slice(0, 8)
          .join(", ")}.`
      );
    }
  }

  if (filters.plotTwist) {
    promptParts.push(
      "Requirement: Must feature an unforgettable, clever plot twist or unexpected climax."
    );
  }

  if (filters.decade && filters.decade !== "all") {
    promptParts.push(`Decade / Era Preference: ${filters.decade}.`);
  }

  if (filters.runtime && filters.runtime !== "all") {
    promptParts.push(`Runtime Preference: ${filters.runtime}.`);
  }

  const excluded = Array.from(
    new Set([
      ...(Array.isArray(filters.excludeGenres) ? filters.excludeGenres : []),
      ...(Array.isArray(userContext?.excludeGenres)
        ? userContext.excludeGenres
        : []),
    ])
  ).slice(0, 15);
  if (excluded.length > 0) {
    promptParts.push(
      `Do NOT recommend movies belonging to these genres: ${excluded.join(", ")}.`
    );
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
    "reason": "1-2 sentence compelling editorial synopsis highlighting what makes the film memorable",
    "moodTags": ["MoodTag1", "MoodTag2", "MoodTag3"],
    "matchExplanation": "1 specific sentence explaining why this matches the user's request, moods, and personal taste"
  }
]
Do not wrap in backticks or markdown if possible. Return ONLY a valid JSON array.`);

  return promptParts.join("\n");
}

/**
 * POST /api/ai/search
 * Protected by Firebase Token Verification and authenticated UID/IP rate limiting.
 */
router.post("/search", verifyFirebaseToken, aiRateLimiter, async (req, res) => {
  try {
    const validation = validateSearchRequestBody(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: "Validation Error",
        message: validation.error,
      });
    }

    const {
      query,
      moods,
      filters,
      userContext,
      refinement,
      language,
      hasUserContext,
    } = validation.sanitized;

    const genAI = getGeminiClient();
    if (!genAI) {
      return res.status(503).json({
        error: "Configuration Error",
        message:
          "Gemini API is not configured on the server. Please set GEMINI_API_KEY in your .env file.",
      });
    }

    const fullPrompt = buildDiscoveryPrompt({
      query,
      moods,
      filters,
      userContext,
      refinement,
      language,
    });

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
      const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();
      try {
        rawRecommendations = JSON.parse(cleaned);
      } catch {
        const lines = cleaned.split(/[\n,]+/).filter(Boolean).slice(0, 5);
        rawRecommendations = lines.map((name) => ({
          title: name.replace(/^\d+[.)]\s*/, "").replace(/[*_"]/g, "").trim(),
          reason: "Recommended based on your discovery query",
          moodTags: moods.length > 0 ? moods : ["Cinema"],
        }));
      }
    }

    const validatedRecs = validateRecommendations(rawRecommendations);
    const movienames = validatedRecs.map((r) => r.title);

    const tmdbKey = process.env.TMDB_API_KEY || process.env.VITE_TMDB_KEY;
    const verifiedPromises = validatedRecs.map((rec) =>
      verifyAndFetchTmdbMovie(rec, tmdbKey)
    );
    const recommendations = await Promise.all(verifiedPromises);

    const movieResults = recommendations.map((m) => (m.id ? [m] : []));

    return res.status(200).json({
      success: true,
      query,
      moods,
      filters,
      refinement,
      personalized: hasUserContext,
      movienames,
      recommendations,
      movieResults,
    });
  } catch (error) {
    console.error("[AI/DISCOVERY] Search error:", error);
    return res.status(500).json({
      error: "AI Discovery Error",
      message:
        process.env.NODE_ENV === "production"
          ? "Unable to generate cinema recommendations right now. Please try again."
          : error.message || "Failed to generate cinema recommendations.",
    });
  }
});

export default router;
