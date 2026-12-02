import React, { useState, useMemo, Suspense, lazy } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import Header from "./Header";
import { removeFromWatchlist } from "../services/firestoreService";
import { removeFromWatchlistState, setSyncError } from "../utils/userDataSlice";
import { setSelectedMovieId } from "../utils/moviesSlice";
import { useToast } from "../context/ToastContext";
import { IMG_CARD_CDN, TMDB_GENRES } from "../utils/constants";
import {
  Trash2,
  Star,
  Play,
  Film,
  Search,
  ArrowUpDown,
  Filter,
  RotateCcw,
} from "lucide-react";

const MovieDetailsModal = lazy(() => import("./MovieDetailsModal"));

const MyList = () => {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.user);
  const selectedMovieId = useSelector((state) => state.movies?.selectedMovieId);
  const { watchlist, isWatchlistLoaded } = useSelector(
    (state) => state.userData
  );
  const { showToast } = useToast();

  const [searchFilter, setSearchFilter] = useState("");
  const [genreFilter, setGenreFilter] = useState("all");
  const [sortBy, setSortBy] = useState("recent"); // "recent", "rating", "title", "year"

  // Extract unique genres present in user's saved watchlist
  const availableGenres = useMemo(() => {
    const genreSet = new Set();
    (watchlist || []).forEach((m) => {
      (m.genre_ids || []).forEach((id) => {
        if (TMDB_GENRES[id]) {
          genreSet.add(id);
        }
      });
    });
    return Array.from(genreSet).map((id) => ({
      id,
      name: TMDB_GENRES[id],
    }));
  }, [watchlist]);

  const filteredMovies = useMemo(() => {
    let list = [...(watchlist || [])];

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      list = list.filter((m) => m.title?.toLowerCase().includes(q));
    }

    if (genreFilter !== "all") {
      const targetGenreId = Number(genreFilter);
      list = list.filter((m) => (m.genre_ids || []).includes(targetGenreId));
    }

    if (sortBy === "rating") {
      list.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    } else if (sortBy === "title") {
      list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    } else if (sortBy === "year") {
      list.sort((a, b) =>
        (b.release_date || "").localeCompare(a.release_date || "")
      );
    }

    return list;
  }, [watchlist, searchFilter, genreFilter, sortBy]);

  const handleResetFilters = () => {
    setSearchFilter("");
    setGenreFilter("all");
    setSortBy("recent");
  };

  const handleRemove = async (e, movie) => {
    e.stopPropagation();
    if (!user?.uid || !movie?.id) return;

    try {
      await removeFromWatchlist(user.uid, movie.id);
      dispatch(removeFromWatchlistState(movie.id));
      showToast(`Removed "${movie.title}" from My List`, "info");
    } catch (err) {
      dispatch(setSyncError(err?.message || "Failed to remove movie from My List."));
      showToast("Failed to remove movie. Please try again.", "error");
    }
  };

  const handleCardKeyDown = (e, movieId) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      dispatch(setSelectedMovieId(movieId));
    }
  };

  const hasActiveFilters = searchFilter.trim() !== "" || genreFilter !== "all";

  return (
    <div className="min-h-screen bg-neutral-950 text-white pb-24 selection:bg-red-600">
      <Header />
      {selectedMovieId && (
        <Suspense fallback={null}>
          <MovieDetailsModal />
        </Suspense>
      )}

      <div className="pt-24 sm:pt-28 max-w-7xl mx-auto px-4 sm:px-8">
        {/* Header Controls */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-6 border-b border-neutral-800">
          <div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              My List
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              {watchlist?.length || 0}{" "}
              {watchlist?.length === 1 ? "movie" : "movies"} saved
              {hasActiveFilters &&
                ` • Showing ${filteredMovies.length} matching`}
            </p>
          </div>

          {watchlist?.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
              {/* Search Filter */}
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Filter saved movies by title"
                  placeholder="Filter list..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="pl-9 pr-3 py-1.5 bg-neutral-900 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:border-red-600 w-full sm:w-48"
                />
              </div>

              {/* Genre Filter */}
              {availableGenres.length > 0 && (
                <div className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-sm text-gray-300">
                  <Filter className="w-3.5 h-3.5 text-gray-400" />
                  <select
                    aria-label="Filter saved movies by genre"
                    value={genreFilter}
                    onChange={(e) => setGenreFilter(e.target.value)}
                    className="bg-transparent text-sm focus:outline-none cursor-pointer"
                  >
                    <option value="all" className="bg-neutral-900">
                      All Genres
                    </option>
                    {availableGenres.map((g) => (
                      <option
                        key={g.id}
                        value={String(g.id)}
                        className="bg-neutral-900"
                      >
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Sort Selector */}
              <div className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-sm text-gray-300">
                <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                <select
                  aria-label="Sort saved movies"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-transparent text-sm focus:outline-none cursor-pointer"
                >
                  <option value="recent" className="bg-neutral-900">
                    Recently Added
                  </option>
                  <option value="rating" className="bg-neutral-900">
                    Highest Rating
                  </option>
                  <option value="title" className="bg-neutral-900">
                    Title (A-Z)
                  </option>
                  <option value="year" className="bg-neutral-900">
                    Newest Release
                  </option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Content Display */}
        {!isWatchlistLoaded ? (
          /* Skeletons */
          <div
            aria-label="Loading saved movies"
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 pt-8"
          >
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="aspect-[2/3] bg-neutral-900 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : filteredMovies.length > 0 ? (
          /* Movie Grid */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 pt-8">
            {filteredMovies.map((movie) => (
              <div
                key={movie.id}
                role="button"
                tabIndex={0}
                aria-label={`Open details for ${movie.title}`}
                onClick={() => dispatch(setSelectedMovieId(movie.id))}
                onKeyDown={(e) => handleCardKeyDown(e, movie.id)}
                className="group relative rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 shadow-md cursor-pointer transition duration-300 transform hover:scale-105 hover:z-20 hover:border-red-600/70 focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                {movie.poster_path ? (
                  <img
                    src={`${IMG_CARD_CDN}${movie.poster_path}`}
                    alt={movie.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full aspect-[2/3] object-cover"
                  />
                ) : (
                  <div className="w-full aspect-[2/3] flex items-center justify-center p-3 text-center bg-neutral-800 text-xs text-gray-400 font-semibold">
                    {movie.title}
                  </div>
                )}

                {/* Remove from list quick button (visible on touch/focus, hover on desktop) */}
                <button
                  type="button"
                  onClick={(e) => handleRemove(e, movie)}
                  aria-label={`Remove ${movie.title} from My List`}
                  className="absolute top-2 right-2 z-30 p-2 bg-black/80 hover:bg-red-600 text-gray-300 hover:text-white rounded-full backdrop-blur opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition shadow-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                {/* Bottom Overlay info */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-100 md:opacity-0 md:group-hover:opacity-100 transition duration-300 flex flex-col justify-end p-3 pointer-events-none">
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
        ) : watchlist?.length > 0 && hasActiveFilters ? (
          /* Filtered Empty State */
          <div className="pt-20 flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4">
            <div className="p-5 bg-neutral-900 border border-neutral-800 rounded-full text-amber-400 shadow-xl">
              <Search className="w-9 h-9" />
            </div>
            <h2 className="text-2xl font-bold">No Matching Movies</h2>
            <p className="text-gray-400 text-sm leading-relaxed">
              None of your {watchlist.length} saved movies match your current search or genre filter.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-2 px-5 py-2.5 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 font-semibold rounded-lg transition flex items-center gap-2 text-sm"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Filters</span>
            </button>
          </div>
        ) : (
          /* True Empty State */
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
