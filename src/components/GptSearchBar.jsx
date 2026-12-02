import React, { useEffect, useRef, useState } from "react";
import lang from "../utils/languageConstants";
import { useDispatch, useSelector } from "react-redux";
import {
  toggleMood,
  clearMoods,
  setFilters,
  resetFilters,
  togglePersonalization,
  clearPendingPrompt,
  clearAiSearch,
} from "../utils/gptSlice";
import { useAiDiscovery } from "../hooks/useAiDiscovery";
import {
  Sparkles,
  Search,
  SlidersHorizontal,
  X,
  RotateCcw,
  Zap,
  UserCheck,
  Wand2,
} from "lucide-react";

export const MOOD_PILLS = [
  { id: "mind-bending", label: "Mind-Bending", emoji: "🧠" },
  { id: "dark-gritty", label: "Dark & Gritty", emoji: "🌑" },
  { id: "thriller", label: "Heart-Pounding", emoji: "⚡" },
  { id: "cozy", label: "Cozy & Nostalgic", emoji: "☕" },
  { id: "tear-jerker", label: "Tear-Jerker", emoji: "💧" },
  { id: "scifi-epic", label: "Sci-Fi Epic", emoji: "🚀" },
  { id: "plot-twist", label: "Shocking Twist", emoji: "🌀" },
  { id: "comedy", label: "Laugh-Out-Loud", emoji: "😂" },
  { id: "surreal", label: "Surreal & Dreamy", emoji: "🌌" },
  { id: "action", label: "Adrenaline Rush", emoji: "🔥" },
];

export const PROMPT_PRESETS = [
  "Mind-bending movies that will make me question reality",
  "Movies similar to Interstellar but with darker storytelling",
  "Underrated psychological thrillers with high suspense",
  "Movies with shocking endings you won't see coming",
  "Comfort movies for a rainy evening at home",
];

const GENRE_OPTIONS = [
  "Horror",
  "Romance",
  "Animation",
  "Comedy",
  "Documentary",
  "Sci-Fi",
];

const GptSearchBar = () => {
  const dispatch = useDispatch();
  const langkey = useSelector((store) => store.config?.lang) || "en";
  const {
    selectedMoods,
    activeFilters,
    isLoading,
    errorMessage,
    personalizationEnabled,
    pendingPrompt,
    recommendations,
  } = useSelector((store) => store.gpt);
  const { preferences, favorites } = useSelector((store) => store.userData);

  const [showFilters, setShowFilters] = useState(false);
  const searchText = useRef(null);
  const { executeDiscovery } = useAiDiscovery();

  const handleSearch = async (overridePrompt = null, options = {}) => {
    const rawQuery =
      overridePrompt !== null
        ? overridePrompt
        : searchText.current?.value || "";

    if (overridePrompt !== null && searchText.current) {
      searchText.current.value = overridePrompt;
    }

    await executeDiscovery({
      query: rawQuery,
      ...options,
    });
  };

  // Auto-run search if navigated from Profile search history
  useEffect(() => {
    if (pendingPrompt) {
      const promptToRun = pendingPrompt;
      dispatch(clearPendingPrompt());
      if (searchText.current) {
        searchText.current.value = promptToRun;
      }
      executeDiscovery({ query: promptToRun });
    }
  }, [pendingPrompt, dispatch, executeDiscovery]);

  const handleGenreExcludeToggle = (genre) => {
    const current = activeFilters.excludeGenres || [];
    const updated = current.includes(genre)
      ? current.filter((g) => g !== genre)
      : [...current, genre];
    dispatch(setFilters({ excludeGenres: updated }));
  };

  const hasSavedTaste =
    (preferences?.favoriteGenres?.length || 0) > 0 ||
    (preferences?.preferredMoods?.length || 0) > 0 ||
    (favorites?.length || 0) > 0;

  const labels = lang[langkey] || lang.en;

  return (
    <div className="pt-24 sm:pt-28 max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
      {/* Title & Badge */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-purple-950/80 border border-purple-500/40 rounded-full text-purple-300 text-xs font-semibold shadow-lg">
          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          <span>Next-Gen Cinema Discovery Studio</span>
        </div>
        <h1 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight text-white drop-shadow">
          What vibe are you in the mood for?
        </h1>
        <p className="text-gray-400 text-xs sm:text-sm max-w-xl mx-auto">
          Describe a plot, feeling, or atmosphere — or combine moods and let Gemini 2.0 unearth personalized recommendations.
        </p>
      </div>

      {/* Personalization Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-900/75 border border-neutral-800 rounded-xl px-4 py-2.5 text-xs backdrop-blur">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => dispatch(togglePersonalization())}
            aria-pressed={personalizationEnabled}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-semibold transition ${
              personalizationEnabled
                ? "bg-emerald-950/80 border-emerald-500/60 text-emerald-300"
                : "bg-neutral-800 border-neutral-700 text-gray-400"
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>
              Taste Personalization: {personalizationEnabled ? "ON" : "OFF"}
            </span>
          </button>

          {personalizationEnabled && hasSavedTaste && (
            <span className="text-gray-400 hidden sm:inline">
              Using{" "}
              {preferences?.favoriteGenres?.length > 0
                ? `${preferences.favoriteGenres.slice(0, 3).join(", ")}`
                : "your saved favorites & history"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasSavedTaste && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => handleSearch("", { useTasteOnly: true })}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-900/50 hover:bg-purple-800/70 border border-purple-500/40 text-purple-200 font-semibold rounded-full transition disabled:opacity-50"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Curate For My Taste</span>
            </button>
          )}
          {recommendations?.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (searchText.current) searchText.current.value = "";
                dispatch(clearAiSearch());
              }}
              className="inline-flex items-center gap-1 text-gray-400 hover:text-white px-2 py-1 transition"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear Results</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Search Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSearch();
        }}
        className="relative bg-neutral-900/90 border border-neutral-700/80 focus-within:border-purple-500 rounded-2xl shadow-2xl p-2 sm:p-2.5 backdrop-blur-xl flex flex-col sm:flex-row items-center gap-2 transition duration-200"
      >
        <div className="relative flex-grow w-full flex items-center">
          <Search className="w-5 h-5 text-gray-400 absolute left-3.5 pointer-events-none" />
          <input
            ref={searchText}
            type="text"
            disabled={isLoading}
            aria-label="Movie discovery prompt"
            className="w-full pl-11 pr-4 py-3 bg-transparent text-white placeholder-gray-400 text-sm sm:text-base focus:outline-none"
            placeholder={
              labels.gptSearchPlaceHolder ||
              "e.g. A gripping sci-fi thriller with mind-bending paradoxes"
            }
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
            className={`px-3 py-3 rounded-xl border text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
              showFilters ||
              Object.values(activeFilters).some(
                (v) => v && v !== "all" && v.length !== 0
              )
                ? "bg-purple-950/80 border-purple-500 text-purple-300"
                : "bg-neutral-800 hover:bg-neutral-700 border-neutral-700 text-gray-300"
            }`}
            title="Advanced Filters"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden md:inline">Filters</span>
          </button>

          <button
            type="submit"
            disabled={isLoading}
            className="flex-1 sm:flex-initial px-6 py-3 bg-gradient-to-r from-red-600 via-purple-700 to-indigo-700 hover:from-red-700 hover:to-indigo-800 disabled:opacity-60 text-white font-bold rounded-xl transition shadow-lg flex items-center justify-center gap-2 text-sm whitespace-nowrap"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Curating...</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 fill-white" />
                <span>Discover</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Collapsible Advanced Filters Drawer */}
      {showFilters && (
        <div className="bg-neutral-900/95 border border-neutral-800 rounded-2xl p-5 shadow-2xl backdrop-blur space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
            <h3 className="text-sm font-bold text-gray-200 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-purple-400" />
              <span>Advanced Discovery Filters</span>
            </h3>
            <button
              type="button"
              onClick={() => dispatch(resetFilters())}
              className="text-xs text-gray-400 hover:text-white flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {/* Decade Selector */}
            <div>
              <label
                htmlFor="filter-decade"
                className="block text-gray-400 font-semibold mb-1.5"
              >
                Era / Decade
              </label>
              <select
                id="filter-decade"
                value={activeFilters.decade || "all"}
                onChange={(e) =>
                  dispatch(setFilters({ decade: e.target.value }))
                }
                className="w-full bg-neutral-800 border border-neutral-700 rounded-lg p-2.5 text-white focus:outline-none focus:border-purple-500"
              >
                <option value="all">Any Era</option>
                <option value="2020s">Recent (2020 - Present)</option>
                <option value="2010s">2010s Hits</option>
                <option value="2000s">2000s Classics</option>
                <option value="1990s">90s Golden Age</option>
                <option value="1980s">80s Nostalgia</option>
                <option value="classic">Vintage &amp; Classics (Pre-1980)</option>
              </select>
            </div>

            {/* Runtime Preference */}
            <div>
              <label
                htmlFor="filter-runtime"
                className="block text-gray-400 font-semibold mb-1.5"
              >
                Runtime
              </label>
              <select
                id="filter-runtime"
                value={activeFilters.runtime || "all"}
                onChange={(e) =>
                  dispatch(setFilters({ runtime: e.target.value }))
                }
                className="w-full bg-neutral-800 border border-neutral-700 rounded-lg p-2.5 text-white focus:outline-none focus:border-purple-500"
              >
                <option value="all">Any Duration</option>
                <option value="short">Quick Watch (&lt; 90 mins)</option>
                <option value="standard">Standard (90 - 120 mins)</option>
                <option value="epic">Epic Cinema (&gt; 150 mins)</option>
              </select>
            </div>

            {/* Plot Twist Toggle */}
            <div className="flex flex-col justify-end">
              <label className="flex items-center gap-2 p-2.5 bg-neutral-800 border border-neutral-700 rounded-lg cursor-pointer hover:border-purple-500 transition select-none">
                <input
                  type="checkbox"
                  checked={Boolean(activeFilters.plotTwist)}
                  onChange={(e) =>
                    dispatch(setFilters({ plotTwist: e.target.checked }))
                  }
                  className="rounded text-purple-600 focus:ring-purple-500 w-4 h-4 bg-neutral-900 border-neutral-600"
                />
                <span className="text-gray-200 font-semibold">
                  Shocking Plot Twist
                </span>
              </label>
            </div>
          </div>

          {/* Exclude Genres */}
          <div>
            <span className="block text-gray-400 font-semibold mb-1.5 text-xs">
              Exclude Genres (Hide unwanted genres)
            </span>
            <div className="flex flex-wrap gap-2">
              {GENRE_OPTIONS.map((g) => {
                const isExcluded = (activeFilters.excludeGenres || []).includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => handleGenreExcludeToggle(g)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                      isExcluded
                        ? "bg-red-950/80 border-red-500 text-red-300"
                        : "bg-neutral-800 border-neutral-700 text-gray-400 hover:text-white"
                    }`}
                  >
                    {isExcluded ? `✕ No ${g}` : `Exclude ${g}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mood Discovery Pills */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-gray-400">
          <span className="font-semibold uppercase tracking-wider text-[11px] text-gray-400">
            Combine Moods ({selectedMoods.length} active)
          </span>
          {selectedMoods.length > 0 && (
            <button
              type="button"
              onClick={() => dispatch(clearMoods())}
              className="text-gray-400 hover:text-red-400 flex items-center gap-1 transition"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear Moods</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {MOOD_PILLS.map((pill) => {
            const isSelected = selectedMoods.includes(pill.label);
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => dispatch(toggleMood(pill.label))}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition duration-200 flex items-center gap-1.5 select-none ${
                  isSelected
                    ? "bg-purple-600 border-purple-400 text-white shadow-[0_0_12px_rgba(168,85,247,0.4)] scale-105"
                    : "bg-neutral-900/80 hover:bg-neutral-800 border-neutral-700 text-gray-300 hover:text-white"
                }`}
              >
                <span>{pill.emoji}</span>
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Prompt Presets */}
      <div className="space-y-2 pt-1">
        <span className="font-semibold uppercase tracking-wider text-[11px] text-gray-400">
          Try a prompt:
        </span>
        <div className="flex flex-wrap gap-2">
          {PROMPT_PRESETS.map((preset, index) => (
            <button
              key={index}
              type="button"
              onClick={() => handleSearch(preset)}
              className="px-3 py-1 bg-neutral-900/60 hover:bg-neutral-800 border border-neutral-800 hover:border-neutral-600 rounded-lg text-xs text-gray-400 hover:text-gray-200 transition text-left"
            >
              &ldquo;{preset}&rdquo;
            </button>
          ))}
        </div>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 bg-red-950/80 border border-red-700/80 text-red-200 text-xs sm:text-sm rounded-xl text-center shadow-lg backdrop-blur flex flex-col sm:flex-row items-center justify-center gap-3"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => handleSearch()}
            className="px-3 py-1 bg-red-700 hover:bg-red-600 text-white text-xs font-semibold rounded-md transition"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
};

export default GptSearchBar;
