import React, { memo, useRef } from "react";
import MovieCard from "./MovieCard";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import usePaginatedMovies from "../hooks/usePaginatedMovies";

const MovieList = memo(({ title, movies, category = null }) => {
  const safeMovies = Array.isArray(movies) ? movies : [];
  const scrollContainerRef = useRef(null);
  const { fetchNextPage, isFetchingMore } = usePaginatedMovies();

  const isCategoryFetching = category ? isFetchingMore[category] : false;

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

  const handleContainerScroll = () => {
    if (!category || isCategoryFetching || !scrollContainerRef.current) return;
    const { scrollLeft, clientWidth, scrollWidth } = scrollContainerRef.current;
    // Trigger infinite scroll when within 300px of horizontal end
    if (scrollLeft + clientWidth >= scrollWidth - 300) {
      fetchNextPage(category);
    }
  };

  return (
    <div className="px-4 md:px-12 py-3 relative group/row">
      <div className="flex items-center justify-between py-2">
        <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-white/90 tracking-wide">
          {title}
        </h2>
        {category && (
          <span className="text-xs text-gray-500 font-medium">
            {safeMovies.length} titles
          </span>
        )}
      </div>

      <div className="relative">
        {/* Left Arrow */}
        {safeMovies.length > 4 && (
          <button
            onClick={() => handleScroll("left")}
            aria-label={`Scroll ${title} left`}
            className="hidden group-hover/row:flex absolute -left-4 md:-left-8 top-1/2 -translate-y-1/2 z-30 bg-black/80 hover:bg-black p-2 rounded-full text-white backdrop-blur transition shadow-xl"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Scrollable Container */}
        <div
          ref={scrollContainerRef}
          onScroll={handleContainerScroll}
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
                  className="w-32 sm:w-40 md:w-48 h-48 sm:h-60 md:h-72 bg-neutral-800/60 rounded-lg animate-pulse shrink-0 mr-3"
                />
              ))}
            </div>
          )}

          {/* Infinite Scroll Loading Spinner at End */}
          {isCategoryFetching && (
            <div className="w-24 sm:w-32 shrink-0 flex flex-col items-center justify-center p-4 bg-neutral-900/60 border border-neutral-800 rounded-lg">
              <Loader2 className="w-6 h-6 text-red-600 animate-spin mb-2" />
              <span className="text-[10px] text-gray-400 font-medium">Loading more...</span>
            </div>
          )}
        </div>

        {/* Right Arrow */}
        {safeMovies.length > 4 && (
          <button
            onClick={() => handleScroll("right")}
            aria-label={`Scroll ${title} right`}
            className="hidden group-hover/row:flex absolute -right-4 md:-right-8 top-1/2 -translate-y-1/2 z-30 bg-black/80 hover:bg-black p-2 rounded-full text-white backdrop-blur transition shadow-xl"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
});

MovieList.displayName = "MovieList";

export default MovieList;
