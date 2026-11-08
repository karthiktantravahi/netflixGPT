import React from "react";
import { useSelector } from "react-redux";
import MovieList from "./MovieList";

const GptMovieSuggestions = () => {
  const { movieResults, movienames } = useSelector((store) => store.gpt);

  if (!movienames || movienames.length === 0) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 mt-8">
      <div className="p-4 md:p-6 bg-black/85 backdrop-blur-md rounded-2xl border border-gray-800 text-white shadow-2xl">
        <h2 className="text-xl md:text-2xl font-bold mb-4 text-purple-400">
          🤖 Gemini AI Recommendations
        </h2>
        <div className="space-y-6">
          {movienames.map((movieName, index) => (
            <MovieList
              key={`${movieName}-${index}`}
              title={movieName}
              movies={movieResults?.[index] || []}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default GptMovieSuggestions;
