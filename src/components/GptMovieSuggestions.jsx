import React from "react";
import { useSelector } from "react-redux";
import AiRecommendationCard from "./AiRecommendationCard";
import { Sparkles, Film, Compass } from "lucide-react";

const GptMovieSuggestions = () => {
  const {
    recommendations,
    activePrompt,
    selectedMoods,
    isLoading,
    errorMessage,
  } = useSelector((store) => store.gpt);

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 pb-24 space-y-8">
      {/* Search Result Summary Header */}
      <div className="bg-gradient-to-r from-purple-950/60 via-neutral-900 to-neutral-900 border border-purple-500/30 p-6 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2 text-purple-400 text-xs font-bold uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4" />
            <span>AI Curated Selection</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">
            {activePrompt ? `"${activePrompt}"` : "Tailored Recommendations"}
          </h2>
          {selectedMoods?.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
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

      {/* Recommended Movies Cinematic Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {recommendations.map((movie, index) => (
          <AiRecommendationCard key={movie.id || `${movie.title}-${index}`} movie={movie} />
        ))}
      </div>
    </div>
  );
};

export default GptMovieSuggestions;
