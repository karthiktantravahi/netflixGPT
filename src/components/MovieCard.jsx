import React, { memo } from "react";
import { useDispatch } from "react-redux";
import { setSelectedMovieId } from "../utils/moviesSlice";
import { IMG_CARD_CDN } from "../utils/constants";
import { Play, Star } from "lucide-react";

const MovieCard = memo(({ movie, posterPath }) => {
  const dispatch = useDispatch();

  const path = movie?.poster_path || posterPath;
  const movieId = movie?.id;
  const title = movie?.title || movie?.name || "Movie";
  const rating = movie?.vote_average;

  const handleClick = () => {
    if (movieId) {
      dispatch(setSelectedMovieId(movieId));
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClick();
    }
  };

  if (!path && !title) return null;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`View details for ${title}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className="group relative w-32 sm:w-40 md:w-48 shrink-0 mr-3 cursor-pointer select-none transition-all duration-300 transform hover:scale-105 hover:z-20 focus:outline-none focus:ring-2 focus:ring-red-600 rounded-lg"
    >
      <div className="relative rounded-lg overflow-hidden bg-neutral-900 border border-neutral-800 shadow-md group-hover:border-red-600/80 group-hover:shadow-[0_0_15px_rgba(229,9,20,0.4)] transition">
        {path ? (
          <img
            src={`${IMG_CARD_CDN}${path}`}
            alt={title}
            loading="lazy"
            decoding="async"
            className="w-full h-48 sm:h-60 md:h-72 object-cover"
          />
        ) : (
          <div className="w-full h-48 sm:h-60 md:h-72 flex flex-col items-center justify-center p-3 text-center bg-neutral-800">
            <span className="text-gray-400 text-xs font-semibold">{title}</span>
          </div>
        )}

        {/* Hover Action Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
          <div className="flex items-center justify-between mb-1">
            <span className="p-2 bg-red-600 rounded-full shadow text-white">
              <Play className="w-3.5 h-3.5 fill-white" />
            </span>
            {rating > 0 && (
              <span className="flex items-center gap-1 text-xs text-amber-400 font-bold bg-black/60 px-2 py-0.5 rounded backdrop-blur">
                <Star className="w-3 h-3 fill-amber-400" />
                <span>{rating.toFixed(1)}</span>
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm font-bold text-white truncate">
            {title}
          </p>
        </div>
      </div>
    </div>
  );
});

MovieCard.displayName = "MovieCard";

export default MovieCard;
