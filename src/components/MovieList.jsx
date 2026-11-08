import React, { useRef } from "react";
import MovieCard from "./MovieCard";
import { ChevronLeft, ChevronRight } from "lucide-react";

const MovieList = ({ title, movies }) => {
  const safeMovies = Array.isArray(movies) ? movies : [];
  const scrollContainerRef = useRef(null);

  const handleScroll = (direction) => {
    if (scrollContainerRef.current) {
      const { scrollLeft, clientWidth } = scrollContainerRef.current;
      const scrollAmount = clientWidth * 0.75;
      scrollContainerRef.current.scrollTo({
        left: direction === "left" ? scrollLeft - scrollAmount : scrollLeft + scrollAmount,
        behavior: "smooth",
      });
    }
  };

  return (
    <div className="px-4 md:px-12 py-3 relative group/row">
      <h2 className="text-lg sm:text-xl md:text-2xl font-bold py-2 text-white/90 tracking-wide">
        {title}
      </h2>

      <div className="relative">
        {/* Left Arrow */}
        {safeMovies.length > 4 && (
          <button
            onClick={() => handleScroll("left")}
            aria-label={`Scroll ${title} left`}
            className="hidden group-hover/row:flex absolute -left-4 md:-left-8 top-1/2 -translate-y-1/2 z-30 bg-black/70 hover:bg-black/90 p-2 rounded-full text-white backdrop-blur transition shadow-xl"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Scrollable Container */}
        <div
          ref={scrollContainerRef}
          className="flex overflow-x-scroll scrollbar-hide py-3 scroll-smooth"
        >
          {safeMovies.length > 0 ? (
            safeMovies.map((movie) => (
              <MovieCard
                key={movie.id || movie.title}
                movie={movie}
                posterPath={movie.poster_path}
              />
            ))
          ) : (
            <div className="flex gap-4 py-6">
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="w-32 sm:w-40 md:w-48 h-48 sm:h-60 md:h-72 bg-neutral-800/60 rounded-lg animate-pulse"
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Arrow */}
        {safeMovies.length > 4 && (
          <button
            onClick={() => handleScroll("right")}
            aria-label={`Scroll ${title} right`}
            className="hidden group-hover/row:flex absolute -right-4 md:-right-8 top-1/2 -translate-y-1/2 z-30 bg-black/70 hover:bg-black/90 p-2 rounded-full text-white backdrop-blur transition shadow-xl"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
};

export default MovieList;
