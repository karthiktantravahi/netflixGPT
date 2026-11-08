import React, { useState, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import Header from "./Header";
import MovieDetailsModal from "./MovieDetailsModal";
import { removeFromWatchlist } from "../services/firestoreService";
import { removeFromWatchlistState } from "../utils/userDataSlice";
import { setSelectedMovieId } from "../utils/moviesSlice";
import { useToast } from "../context/ToastContext";
import { IMG_CDN } from "../utils/constants";
import { Trash2, Star, Play, Film, Search, ArrowUpDown } from "lucide-react";

const MyList = () => {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.user);
  const { watchlist, isWatchlistLoaded } = useSelector((state) => state.userData);
  const { showToast } = useToast();

  const [searchFilter, setSearchFilter] = useState("");
  const [sortBy, setSortBy] = useState("recent"); // "recent", "rating", "title"

  const filteredMovies = useMemo(() => {
    let list = [...(watchlist || [])];

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      list = list.filter((m) => m.title?.toLowerCase().includes(q));
    }

    if (sortBy === "rating") {
      list.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    } else if (sortBy === "title") {
      list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    }

    return list;
  }, [watchlist, searchFilter, sortBy]);

  const handleRemove = async (e, movie) => {
    e.stopPropagation();
    if (!user?.uid || !movie?.id) return;

    try {
      await removeFromWatchlist(user.uid, movie.id);
      dispatch(removeFromWatchlistState(movie.id));
      showToast(`Removed "${movie.title}" from My List`, "info");
    } catch {
      showToast("Failed to remove movie. Please try again.", "error");
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-white pb-24 selection:bg-red-600">
      <Header />
      <MovieDetailsModal />

      <div className="pt-24 sm:pt-28 max-w-7xl mx-auto px-4 sm:px-8">
        {/* Header Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-neutral-800">
          <div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              My List
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              {watchlist?.length || 0} {watchlist?.length === 1 ? "movie" : "movies"} saved
            </p>
          </div>

          {watchlist?.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              {/* Search Filter */}
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter list..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="pl-9 pr-3 py-1.5 bg-neutral-900 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:border-red-600 w-full sm:w-48"
                />
              </div>

              {/* Sort Selector */}
              <div className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-700 rounded-lg px-2 py-1 text-sm text-gray-300">
                <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-transparent text-sm focus:outline-none cursor-pointer"
                >
                  <option value="recent" className="bg-neutral-900">Recently Added</option>
                  <option value="rating" className="bg-neutral-900">Highest Rating</option>
                  <option value="title" className="bg-neutral-900">Title (A-Z)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Content Display */}
        {!isWatchlistLoaded ? (
          /* Skeletons */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 pt-8">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="aspect-[2/3] bg-neutral-900 rounded-lg animate-pulse"
              />
            ))}
          </div>
        ) : filteredMovies.length > 0 ? (
          /* Movie Grid */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 pt-8">
            {filteredMovies.map((movie) => (
              <div
                key={movie.id}
                onClick={() => dispatch(setSelectedMovieId(movie.id))}
                className="group relative rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 shadow-md cursor-pointer transition duration-300 transform hover:scale-105 hover:z-20 hover:border-red-600/70"
              >
                {movie.poster_path ? (
                  <img
                    src={`${IMG_CDN}${movie.poster_path}`}
                    alt={movie.title}
                    loading="lazy"
                    className="w-full aspect-[2/3] object-cover"
                  />
                ) : (
                  <div className="w-full aspect-[2/3] flex items-center justify-center p-3 text-center bg-neutral-800 text-xs text-gray-400 font-semibold">
                    {movie.title}
                  </div>
                )}

                {/* Remove from list quick button */}
                <button
                  onClick={(e) => handleRemove(e, movie)}
                  aria-label="Remove from My List"
                  className="absolute top-2 right-2 z-30 p-2 bg-black/80 hover:bg-red-600 text-gray-300 hover:text-white rounded-full backdrop-blur opacity-0 group-hover:opacity-100 transition shadow-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                {/* Bottom Overlay info */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition duration-300 flex flex-col justify-end p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="p-1.5 bg-red-600 rounded-full text-white">
                      <Play className="w-3 h-3 fill-white" />
                    </span>
                    {movie.vote_average > 0 && (
                      <span className="flex items-center gap-1 text-xs text-amber-400 font-bold bg-black/60 px-2 py-0.5 rounded">
                        <Star className="w-3 h-3 fill-amber-400" />
                        <span>{movie.vote_average.toFixed(1)}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    {movie.title}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* Empty State */
          <div className="pt-20 flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4">
            <div className="p-5 bg-neutral-900 border border-neutral-800 rounded-full text-red-500 shadow-xl">
              <Film className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-bold">Your List is Empty</h2>
            <p className="text-gray-400 text-sm leading-relaxed">
              Explore the library, find movies you love, and click &ldquo;+ Add to My List&rdquo; to keep them ready to stream.
            </p>
            <Link
              to="/browse"
              className="mt-2 px-6 py-2.5 bg-red-600 hover:bg-red-700 font-semibold rounded-lg transition shadow-lg text-sm"
            >
              Explore Movies
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyList;
