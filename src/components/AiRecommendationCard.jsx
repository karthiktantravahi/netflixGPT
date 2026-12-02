import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { setSelectedMovieId } from "../utils/moviesSlice";
import { setSyncError } from "../utils/userDataSlice";
import {
  addToWatchlist,
  removeFromWatchlist,
  addToFavorites,
  removeFromFavorites,
} from "../services/firestoreService";
import { useToast } from "../context/ToastContext";
import { IMG_CDN } from "../utils/constants";
import {
  Play,
  Plus,
  Check,
  Heart,
  Star,
  Sparkles,
  Calendar,
  Film,
  Compass,
} from "lucide-react";

const BACKDROP_CDN = "https://image.tmdb.org/t/p/w780";

const AiRecommendationCard = ({ movie }) => {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.user);
  const { watchlist, favorites } = useSelector((state) => state.userData);
  const { showToast } = useToast();

  const movieId = movie.id;
  const isInWatchlist =
    Boolean(movieId) && watchlist?.some((m) => String(m.id) === String(movieId));
  const isFavorite =
    Boolean(movieId) && favorites?.some((m) => String(m.id) === String(movieId));

  const handleOpenDetails = () => {
    if (movieId) {
      dispatch(setSelectedMovieId(movieId));
    } else {
      showToast(
        `"${movie.title}" could not be matched to a verified TMDB entry.`,
        "info"
      );
    }
  };

  const handleCardKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleOpenDetails();
    }
  };

  const handleToggleWatchlist = async (e) => {
    e.stopPropagation();
    if (!user?.uid || !movieId) return;

    try {
      if (isInWatchlist) {
        await removeFromWatchlist(user.uid, movieId);
        showToast(`Removed "${movie.title}" from My List`, "info");
      } else {
        await addToWatchlist(user.uid, movie);
        showToast(`Added "${movie.title}" to My List!`, "success");
      }
    } catch (err) {
      dispatch(setSyncError(err?.message || "Failed to update My List."));
      showToast("Failed to update My List.", "error");
    }
  };

  const handleToggleFavorites = async (e) => {
    e.stopPropagation();
    if (!user?.uid || !movieId) return;

    try {
      if (isFavorite) {
        await removeFromFavorites(user.uid, movieId);
        showToast(`Removed "${movie.title}" from Favorites`, "info");
      } else {
        await addToFavorites(user.uid, movie);
        showToast(`Added "${movie.title}" to Favorites!`, "success");
      }
    } catch (err) {
      dispatch(setSyncError(err?.message || "Failed to update Favorites."));
      showToast("Failed to update Favorites.", "error");
    }
  };

  const releaseYear = movie.release_date
    ? new Date(movie.release_date).getFullYear()
    : movie.aiYear || null;

  const reasonText = movie.aiReason || movie.reason;
  const matchText =
    movie.matchExplanation && movie.matchExplanation !== reasonText
      ? movie.matchExplanation
      : null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleOpenDetails}
      onKeyDown={handleCardKeyDown}
      aria-label={`Inspect ${movie.title}`}
      className="group relative bg-neutral-900/90 border border-neutral-800 hover:border-purple-500/70 focus:outline-none focus:ring-2 focus:ring-purple-500 rounded-2xl overflow-hidden shadow-2xl transition duration-300 flex flex-col justify-between cursor-pointer transform hover:-translate-y-1.5"
    >
      {/* Top Banner Image (Backdrop or Poster) */}
      <div className="relative aspect-video w-full bg-neutral-950 overflow-hidden">
        {movie.backdrop_path || movie.poster_path ? (
          <img
            src={
              movie.backdrop_path
                ? `${BACKDROP_CDN}${movie.backdrop_path}`
                : `${IMG_CDN}${movie.poster_path}`
            }
            alt={movie.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-neutral-900 text-gray-400">
            <Film className="w-8 h-8 text-neutral-700 mb-1" />
            <span className="text-xs font-semibold text-center">{movie.title}</span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-neutral-900/30 to-transparent" />

        {/* Match Badge */}
        <div className="absolute top-3 left-3 flex items-center gap-1 bg-purple-950/85 border border-purple-500/50 backdrop-blur-md px-2.5 py-1 rounded-full text-[11px] font-bold text-purple-200 shadow">
          <Sparkles className="w-3 h-3 text-purple-300" />
          <span>{movie.isVerified === false ? "AI Suggestion" : "AI Curated"}</span>
        </div>

        {/* Favorite & List quick buttons */}
        {movieId && (
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleFavorites}
              aria-label={isFavorite ? `Remove ${movie.title} from Favorites` : `Add ${movie.title} to Favorites`}
              className={`p-2 rounded-full backdrop-blur-md border transition ${
                isFavorite
                  ? "bg-red-950/90 border-red-500 text-red-500"
                  : "bg-black/60 hover:bg-neutral-800 border-neutral-700 text-gray-300 hover:text-white"
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${isFavorite ? "fill-red-500" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={handleToggleWatchlist}
              aria-label={isInWatchlist ? `Remove ${movie.title} from My List` : `Add ${movie.title} to My List`}
              className={`p-2 rounded-full backdrop-blur-md border transition ${
                isInWatchlist
                  ? "bg-emerald-950/90 border-emerald-500 text-emerald-400"
                  : "bg-black/60 hover:bg-neutral-800 border-neutral-700 text-gray-300 hover:text-white"
              }`}
            >
              {isInWatchlist ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Card Content & AI Reasoning */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div>
          {/* Title & Metadata */}
          <div className="flex items-start justify-between gap-2 mb-2">
            <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-purple-300 transition line-clamp-1">
              {movie.title}
            </h3>
            {movie.vote_average > 0 && (
              <span className="flex items-center gap-1 text-xs text-amber-400 font-bold bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20 shrink-0">
                <Star className="w-3 h-3 fill-amber-400" />
                <span>{movie.vote_average.toFixed(1)}</span>
              </span>
            )}
          </div>

          {/* Release Year & Genre */}
          <div className="flex items-center gap-3 text-xs text-gray-400 mb-3">
            {releaseYear && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3 text-gray-500" />
                <span>{releaseYear}</span>
              </span>
            )}
            {movie.genre && (
              <span className="bg-neutral-800 px-2 py-0.5 rounded text-[11px] text-gray-300 border border-neutral-700">
                {movie.genre}
              </span>
            )}
          </div>

          {/* AI Recommendation Reason */}
          {reasonText && (
            <div className="p-3 bg-purple-950/30 border border-purple-900/40 rounded-xl mb-2.5">
              <p className="text-xs text-purple-200/90 leading-relaxed italic">
                &ldquo;{reasonText}&rdquo;
              </p>
            </div>
          )}

          {/* Specific Match Explanation */}
          {matchText && (
            <div className="flex items-start gap-2 text-xs text-emerald-300/90 bg-emerald-950/25 border border-emerald-800/40 rounded-lg px-3 py-2 mb-3">
              <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span className="leading-snug">{matchText}</span>
            </div>
          )}

          {/* Mood Tags */}
          {movie.moodTags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {movie.moodTags.slice(0, 3).map((tag, idx) => (
                <span
                  key={idx}
                  className="text-[10px] bg-neutral-800/90 text-gray-300 px-2 py-0.5 rounded-full border border-neutral-700 font-medium"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Footer Action Button */}
        <div className="pt-2 border-t border-neutral-800/80">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenDetails();
            }}
            className="w-full py-2 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1.5 shadow"
          >
            <Play className="w-3 h-3 fill-white" />
            <span>{movieId ? "Explore & Watch Trailer" : "TMDB Details Unavailable"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AiRecommendationCard;
