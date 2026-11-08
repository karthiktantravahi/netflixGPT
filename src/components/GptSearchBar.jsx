import React, { useRef, useState } from "react";
import lang from "../utils/languageConstants";
import { useDispatch, useSelector } from "react-redux";
import { API_OPTIONS, TMDB_BASE_URL } from "../utils/constants";
import { addGptMovieResult } from "../utils/gptSlice";
import { getAiMovieRecommendations } from "../services/aiService";
import { recordSearchHistory } from "../services/firestoreService";
import { Sparkles, Search } from "lucide-react";

const GptSearchBar = () => {
  const dispatch = useDispatch();
  const user = useSelector((store) => store.user);
  const langkey = useSelector((store) => store.config.lang) || "en";
  const searchText = useRef(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Client-side TMDB fallback if server doesn't proxy TMDB
  const searchMovieTmdbFallback = async (movieName) => {
    try {
      const response = await fetch(
        `${TMDB_BASE_URL}/search/movie?query=${encodeURIComponent(
          movieName.trim()
        )}&include_adult=false&language=en-US&page=1`,
        API_OPTIONS
      );
      if (!response.ok) return [];
      const json = await response.json();
      return json.results || [];
    } catch {
      return [];
    }
  };

  const handleGptSearchClick = async () => {
    const query = searchText.current?.value?.trim();
    if (!query) {
      setErrorMessage("Please enter a genre, vibe, or plot description.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      // Call secure backend route
      const aiData = await getAiMovieRecommendations(query, langkey);

      const movienames = aiData.movienames || [];
      let movieResults = aiData.movieResults || [];

      // If server didn't resolve TMDB results directly, resolve via client fallback
      if (!movieResults.length && movienames.length) {
        const promises = movienames.map((movie) => searchMovieTmdbFallback(movie));
        movieResults = await Promise.all(promises);
      }

      dispatch(
        addGptMovieResult({
          movienames,
          movieResults,
        })
      );

      // Record search history in Firestore
      if (user?.uid && movienames.length > 0) {
        recordSearchHistory(user.uid, query, movienames);
      }
    } catch (error) {
      console.error("[AI-SEARCH] Request failed:", error);
      setErrorMessage(
        error.message || "Failed to generate recommendations. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const labels = lang[langkey] || lang.en;

  return (
    <div className="pt-[30%] sm:pt-[15%] md:pt-[10%] flex flex-col items-center px-4">
      <form
        className="w-full md:w-3/4 lg:w-1/2 bg-black/85 backdrop-blur-md rounded-2xl p-2.5 border border-purple-500/30 shadow-2xl flex flex-col sm:flex-row gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          handleGptSearchClick();
        }}
      >
        <div className="relative flex-grow flex items-center">
          <Search className="w-5 h-5 text-gray-400 absolute left-3 pointer-events-none" />
          <input
            ref={searchText}
            type="text"
            disabled={isLoading}
            className="w-full pl-10 pr-3 py-3 md:py-3.5 bg-neutral-900 text-white rounded-xl border border-neutral-700 focus:outline-none focus:border-purple-500 transition text-sm md:text-base placeholder-gray-400"
            placeholder={labels.gptSearchPlaceHolder}
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="py-3 px-6 bg-gradient-to-r from-red-600 to-purple-700 hover:from-red-700 hover:to-purple-800 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold rounded-xl transition whitespace-nowrap flex items-center justify-center gap-2 shadow-lg"
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Thinking...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-purple-200" />
              <span>{labels.search}</span>
            </>
          )}
        </button>
      </form>

      {errorMessage && (
        <div className="mt-3 p-3 bg-red-950/80 border border-red-700 text-red-200 text-sm rounded-lg max-w-lg text-center backdrop-blur shadow">
          {errorMessage}
        </div>
      )}
    </div>
  );
};

export default GptSearchBar;
