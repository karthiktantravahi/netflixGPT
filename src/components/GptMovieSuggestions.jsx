import React from "react";
import { useSelector } from "react-redux";
import AiRecommendationCard from "./AiRecommendationCard";
import { useAiDiscovery } from "../hooks/useAiDiscovery";
import { Sparkles, Compass, Sliders, UserCheck } from "lucide-react";

export const REFINEMENT_OPTIONS = [
  { id: "twist", label: "More Plot Twists", directive: "More shocking plot twists and unpredictable endings" },
  { id: "darker", label: "Darker Tone", directive: "Darker, grittier, and more intense atmosphere" },
  { id: "uplifting", label: "Lighter & Uplifting", directive: "Lighter, warmer, and more uplifting emotional tone" },
  { id: "gems", label: "Hidden Indie Gems", directive: "Lesser-known underrated indie or international hidden gems" },
  { id: "shorter", label: "Under 100 Mins", directive: "Tighter pacing with runtime under 100 minutes" },
];

const GptMovieSuggestions = () => {
  const {
    recommendations,
    activePrompt,
    activeRefinement,
    selectedMoods,
    isPersonalizedResult,
    isLoading,
  } = useSelector((store) => store.gpt);

  const { executeDiscovery } = useAiDiscovery();

  const handleRefine = (directive) => {
    executeDiscovery({ refinement: directive });
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 space-y-6">
        <div className="flex items-center gap-3 text-purple-300 animate-pulse">
          <Sparkles className="w-5 h-5 animate-spin" />
          <h2 className="text-xl font-bold">
            Gemini 2.0 is crafting your personalized cinema recommendations...
          </h2>
        </div>

        {/* Skeletons Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-xl animate-pulse space-y-4 p-4"
            >
              <div className="aspect-video w-full bg-neutral-800 rounded-xl" />
              <div className="h-5 w-3/4 bg-neutral-800 rounded" />
              <div className="h-16 w-full bg-neutral-800/60 rounded" />
              <div className="h-4 w-1/2 bg-neutral-800 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!recommendations || recommendations.length === 0) {
    return (
      <div className="max-w-2xl mx-auto text-center py-16 px-4 space-y-4">
        <div className="p-4 bg-purple-950/40 border border-purple-500/20 text-purple-400 rounded-full inline-flex shadow-inner">
          <Compass className="w-10 h-10" />
        </div>
        <h3 className="text-xl font-bold text-white">Your Cinema Journey Awaits</h3>
        <p className="text-gray-400 text-sm leading-relaxed">
          Select mood pills above or describe the exact storyline, atmosphere, or twist you crave. Our AI recommendation system will match your taste with verified TMDB films.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 pb-24 space-y-6">
      {/* Search Result Summary Header */}
      <div className="bg-gradient-to-r from-purple-950/60 via-neutral-900 to-neutral-900 border border-purple-500/30 p-6 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 backdrop-blur-md">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-purple-400 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-4 h-4" />
            <span>AI Curated Selection</span>
            {isPersonalizedResult && (
              <span className="inline-flex items-center gap-1 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 px-2 py-0.5 rounded-full normal-case">
                <UserCheck className="w-3 h-3" />
                <span>Personalized</span>
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">
            {activePrompt ? `"${activePrompt}"` : "Tailored Recommendations"}
          </h2>
          {activeRefinement && (
            <p className="text-xs text-purple-300">
              Refined for: <span className="font-semibold">{activeRefinement}</span>
            </p>
          )}
          {selectedMoods?.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {selectedMoods.map((mood) => (
                <span
                  key={mood}
                  className="text-xs bg-purple-900/50 text-purple-200 border border-purple-700/60 px-2.5 py-0.5 rounded-full"
                >
                  {mood}
                </span>
              ))}
            </div>
          )}
        </div>

        <span className="text-xs text-gray-400 shrink-0 self-start md:self-auto bg-neutral-800/80 px-3 py-1.5 rounded-lg border border-neutral-700">
          {recommendations.length} Verified Titles
        </span>
      </div>

      {/* Recommendation Refinement Controls */}
      <div className="flex flex-wrap items-center gap-2 bg-neutral-900/75 border border-neutral-800 rounded-xl p-3 backdrop-blur">
        <span className="text-xs font-semibold text-gray-400 flex items-center gap-1.5 mr-1">
          <Sliders className="w-3.5 h-3.5 text-purple-400" />
          <span>Refine Results:</span>
        </span>
        {REFINEMENT_OPTIONS.map((opt) => {
          const isActive = activeRefinement === opt.directive;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleRefine(opt.directive)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                isActive
                  ? "bg-purple-700 border-purple-400 text-white"
                  : "bg-neutral-800 hover:bg-neutral-700 border-neutral-700 text-gray-300 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Recommended Movies Cinematic Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {recommendations.map((movie, index) => (
          <AiRecommendationCard
            key={movie.id || `${movie.title}-${index}`}
            movie={movie}
          />
        ))}
      </div>
    </div>
  );
};

export default GptMovieSuggestions;
