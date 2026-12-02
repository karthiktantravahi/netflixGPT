import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  addGptMovieResult,
  setAiError,
  setAiLoading,
} from "../utils/gptSlice";
import { setSyncError } from "../utils/userDataSlice";
import { getAiMovieRecommendations } from "../services/aiService";
import { recordSearchHistory } from "../services/firestoreService";

/**
 * Builds personalization context payload from saved user preferences,
 * favorites, and recent watch history.
 */
export function buildUserContext(preferences, favorites = [], watchHistory = []) {
  const likedTitles = Array.from(
    new Set([
      ...(favorites || []).map((m) => m.title).filter(Boolean),
      ...(watchHistory || []).slice(0, 4).map((m) => m.title).filter(Boolean),
    ])
  ).slice(0, 8);

  return {
    favoriteGenres: preferences?.favoriteGenres || [],
    preferredMoods: preferences?.preferredMoods || [],
    excludeGenres: preferences?.excludeGenres || [],
    likedTitles,
  };
}

export const useAiDiscovery = () => {
  const dispatch = useDispatch();
  const user = useSelector((store) => store.user);
  const userId = user?.uid;
  const langkey = useSelector((store) => store.config?.lang) || "en";
  const {
    selectedMoods = [],
    activeFilters = {},
    activePrompt = "",
    personalizationEnabled = true,
    isLoading = false,
  } = useSelector((store) => store.gpt) || {};
  const { preferences = {}, favorites = [], watchHistory = [] } =
    useSelector((store) => store.userData) || {};

  const executeDiscovery = useCallback(
    async ({
      query = null,
      moods = null,
      refinement = "",
      useTasteOnly = false,
    } = {}) => {
      const targetQuery =
        query !== null ? String(query).trim() : activePrompt || "";
      const targetMoods =
        moods !== null
          ? moods
          : useTasteOnly && selectedMoods.length === 0
          ? preferences?.preferredMoods || []
          : selectedMoods;

      const effectivePersonalization =
        personalizationEnabled && preferences?.usePersonalization !== false;

      const userContext = effectivePersonalization
        ? buildUserContext(preferences, favorites, watchHistory)
        : null;

      const hasContextSignals =
        userContext &&
        (userContext.favoriteGenres.length > 0 ||
          userContext.preferredMoods.length > 0 ||
          userContext.likedTitles.length > 0);

      if (!targetQuery && targetMoods.length === 0 && !hasContextSignals) {
        dispatch(
          setAiError(
            "Please type a description, select a mood pill, or save taste preferences in your Profile."
          )
        );
        return false;
      }

      // Merge user saved decade/runtime defaults when active filters are left as 'all'
      const effectiveFilters = {
        ...activeFilters,
        decade:
          activeFilters.decade && activeFilters.decade !== "all"
            ? activeFilters.decade
            : effectivePersonalization && preferences?.preferredDecade
            ? preferences.preferredDecade
            : "all",
        runtime:
          activeFilters.runtime && activeFilters.runtime !== "all"
            ? activeFilters.runtime
            : effectivePersonalization && preferences?.preferredRuntime
            ? preferences.preferredRuntime
            : "all",
      };

      dispatch(setAiLoading(true));

      try {
        const result = await getAiMovieRecommendations({
          query: targetQuery,
          moods: targetMoods,
          filters: effectiveFilters,
          userContext,
          refinement,
          language: langkey,
        });

        const displayPrompt =
          targetQuery ||
          (targetMoods.length > 0
            ? targetMoods.join(" + ")
            : "Curated For Your Taste");

        dispatch(
          addGptMovieResult({
            recommendations: result.recommendations || [],
            movienames: result.movienames || [],
            movieResults: result.movieResults || [],
            query: displayPrompt,
            refinement,
            personalized: Boolean(result.personalized),
          })
        );

        if (userId && result.movienames?.length > 0) {
          recordSearchHistory(userId, displayPrompt, result.movienames).catch(
            (historyErr) => {
              console.error("[FIRESTORE] Failed to save search history:", historyErr);
              dispatch(
                setSyncError(
                  historyErr?.message || "Failed to save AI search history."
                )
              );
            }
          );
        }

        return true;
      } catch (err) {
        console.error("[AI-SEARCH] Request error:", err);
        dispatch(
          setAiError(
            err.message || "Failed to generate recommendations. Please try again."
          )
        );
        return false;
      }
    },
    [
      dispatch,
      userId,
      langkey,
      selectedMoods,
      activeFilters,
      activePrompt,
      personalizationEnabled,
      preferences,
      favorites,
      watchHistory,
    ]
  );

  return { executeDiscovery, isLoading };
};

export default useAiDiscovery;
