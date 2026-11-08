import React, { useRef, useState } from "react";
import lang from "../utils/languageConstants";
import { useDispatch, useSelector } from "react-redux";
import { API_OPTIONS, TMDB_BASE_URL } from "../utils/constants";
import { addGptMovieResult } from "../utils/gptSlice";
import { getAiMovieRecommendations } from "../services/aiService";

const GptSearchBar = () => {
  const dispatch = useDispatch();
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
    <div className="pt-[35%] md:pt-[10%] flex flex-col items-center px-4">
      <form
        className="w-full md:w-3/4 lg:w-1/2 bg-black/80 backdrop-blur-md rounded-xl p-2 border border-gray-700/60 shadow-2xl flex flex-col sm:flex-row gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          handleGptSearchClick();
        }}
      >
        <input
          ref={searchText}
          type="text"
          disabled={isLoading}
          className="p-3 md:p-4 flex-grow bg-neutral-900 text-white rounded-lg border border-gray-700 focus:outline-none focus:border-red-600 transition text-sm md:text-base placeholder-gray-400"
          placeholder={labels.gptSearchPlaceHolder}
        />
        <button
          type="submit"
          disabled={isLoading}
          className="py-3 px-6 bg-red-600 hover:bg-red-700 disabled:bg-red-800 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition whitespace-nowrap flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <>
              <svg
                className="animate-spin h-5 w-5 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              <span>Searching AI...</span>
            </>
          ) : (
            labels.search
          )}
        </button>
      </form>

      {errorMessage && (
        <div className="mt-3 p-3 bg-red-950/80 border border-red-700 text-red-200 text-sm rounded-lg max-w-lg text-center backdrop-blur">
          {errorMessage}
        </div>
      )}
    </div>
  );
};

export default GptSearchBar;
