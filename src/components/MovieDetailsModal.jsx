import React, { useEffect, useState, useCallback, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { clearSelectedMovieId, setSelectedMovieId } from "../utils/moviesSlice";
import { addToWatchHistoryState, setSyncError } from "../utils/userDataSlice";
import { API_OPTIONS, TMDB_BASE_URL, IMG_CDN, IMG_CARD_CDN } from "../utils/constants";
import {
  addToWatchlist,
  removeFromWatchlist,
  addToFavorites,
  removeFromFavorites,
  recordWatchHistory,
} from "../services/firestoreService";
import { useToast } from "../context/ToastContext";
import {
  X,
  Play,
  Plus,
  Check,
  Heart,
  Star,
  Clock,
  Calendar,
  Film,
  AlertCircle,
  RotateCcw,
} from "lucide-react";

const BACKDROP_CDN = "https://image.tmdb.org/t/p/w1280";

const MovieDetailsModal = () => {
  const dispatch = useDispatch();
  const selectedMovieId = useSelector((state) => state.movies?.selectedMovieId);
  const user = useSelector((state) => state.user);
  const { watchlist, favorites } = useSelector((state) => state.userData);
  const { showToast } = useToast();

  const [detailsState, setDetailsState] = useState({
    loadedId: null,
    movie: null,
    credits: null,
    trailerKey: null,
    similarMovies: [],
    error: null,
  });
  const [isPlayingTrailer, setIsPlayingTrailer] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const closeButtonRef = useRef(null);

  const isInWatchlist = watchlist?.some(
    (m) => String(m.id) === String(selectedMovieId)
  );
  const isFavorite = favorites?.some(
    (m) => String(m.id) === String(selectedMovieId)
  );

  const handleClose = useCallback(() => {
    dispatch(clearSelectedMovieId());
    setIsPlayingTrailer(false);
  }, [dispatch]);

  // Handle ESC key & initial focus when modal opens
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") handleClose();
    };
    if (selectedMovieId) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
      closeButtonRef.current?.focus();
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [selectedMovieId, handleClose]);

  // Fetch full details from TMDB
  useEffect(() => {
    if (!selectedMovieId) return;

    let isMounted = true;

    const fetchAllDetails = async () => {
      try {
        const [movieRes, creditsRes, videosRes, similarRes] = await Promise.all([
          fetch(
            `${TMDB_BASE_URL}/movie/${selectedMovieId}?language=en-US`,
            API_OPTIONS
          ),
          fetch(
            `${TMDB_BASE_URL}/movie/${selectedMovieId}/credits?language=en-US`,
            API_OPTIONS
          ),
          fetch(
            `${TMDB_BASE_URL}/movie/${selectedMovieId}/videos?language=en-US`,
            API_OPTIONS
          ),
          fetch(
            `${TMDB_BASE_URL}/movie/${selectedMovieId}/similar?language=en-US&page=1`,
            API_OPTIONS
          ),
        ]);

        if (!movieRes.ok) {
          throw new Error("Unable to load movie details from TMDB.");
        }

        const movieData = await movieRes.json();
        const creditsData = creditsRes.ok ? await creditsRes.json() : null;
        const videosData = videosRes.ok ? await videosRes.json() : null;
        const similarData = similarRes.ok ? await similarRes.json() : null;

        if (!isMounted) return;

        const trailers = (videosData?.results || []).filter(
          (v) => v.type === "Trailer" && v.site === "YouTube"
        );
        const trailer =
          trailers.length > 0 ? trailers[0] : videosData?.results?.[0];

        setIsPlayingTrailer(false);
        setDetailsState({
          loadedId: selectedMovieId,
          movie: movieData,
          credits: creditsData,
          trailerKey: trailer?.key || null,
          similarMovies: (similarData?.results || []).slice(0, 6),
          error: null,
        });

        // Record watch history asynchronously and update Redux immediately
        if (user?.uid) {
          recordWatchHistory(user.uid, movieData)
            .then((saved) => {
              if (saved) {
                dispatch(addToWatchHistoryState(saved));
              }
            })
            .catch((historyErr) => {
              console.error("[FIRESTORE] Failed to record watch history:", historyErr);
              dispatch(
                setSyncError(
                  historyErr?.message || "Failed to save viewing history."
                )
              );
            });
        }
      } catch (err) {
        console.error("[TMDB/MODAL] Error fetching movie details:", err);
        if (isMounted) {
          setDetailsState({
            loadedId: selectedMovieId,
            movie: null,
            credits: null,
            trailerKey: null,
            similarMovies: [],
            error: err.message || "Movie details could not be loaded.",
          });
        }
      }
    };

    fetchAllDetails();

    return () => {
      isMounted = false;
    };
  }, [selectedMovieId, user?.uid, dispatch, retryToken]);

  if (!selectedMovieId) return null;

  const isLoading = detailsState.loadedId !== selectedMovieId;
  const { movie, credits, trailerKey, similarMovies, error } = detailsState;

  const handleRetry = () => {
    setDetailsState((prev) => ({ ...prev, loadedId: null, error: null }));
    setRetryToken((c) => c + 1);
  };

  const handleToggleWatchlist = async () => {
    if (!user?.uid || !movie) return;
    try {
      if (isInWatchlist) {
        await removeFromWatchlist(user.uid, movie.id);
        showToast(`Removed "${movie.title}" from My List`, "info");
      } else {
        await addToWatchlist(user.uid, movie);
        showToast(`Added "${movie.title}" to My List!`, "success");
      }
    } catch (err) {
      dispatch(setSyncError(err?.message || "Failed to update My List."));
      showToast("Failed to update My List. Check network connection.", "error");
    }
  };

  const handleToggleFavorites = async () => {
    if (!user?.uid || !movie) return;
    try {
      if (isFavorite) {
        await removeFromFavorites(user.uid, movie.id);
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

  const runtimeString = movie?.runtime
    ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m`
    : null;

  const releaseYear = movie?.release_date
    ? new Date(movie.release_date).getFullYear()
    : null;

  const director = credits?.crew?.find(
    (c) => c.job === "Director" || c.department === "Directing"
  )?.name;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={movie ? "modal-movie-title" : undefined}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto bg-black/80 backdrop-blur-md transition-opacity"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-4xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl text-white my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={handleClose}
          aria-label="Close details"
          className="absolute top-4 right-4 z-20 bg-neutral-900/80 hover:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-white p-2.5 rounded-full text-white backdrop-blur transition shadow-lg"
        >
          <X className="w-5 h-5" />
        </button>

        {isLoading ? (
          <div className="p-8 flex flex-col items-center justify-center min-h-[400px] space-y-4">
            <div className="w-12 h-12 border-4 border-neutral-700 border-t-red-600 rounded-full animate-spin" />
            <p className="text-gray-400 text-sm animate-pulse">
              Loading cinematic preview...
            </p>
          </div>
        ) : error ? (
          <div className="p-10 flex flex-col items-center justify-center min-h-[340px] text-center space-y-4">
            <div className="p-4 bg-red-950/60 border border-red-700/60 rounded-full text-red-400">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold">Could not load movie details</h2>
            <p className="text-gray-400 text-sm max-w-md">{error}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : movie ? (
          <div className="overflow-y-auto">
            {/* Hero Backdrop / Video Player Header */}
            <div className="relative aspect-video w-full bg-black">
              {isPlayingTrailer && trailerKey ? (
                <iframe
                  className="w-full h-full"
                  src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&controls=1&rel=0&modestbranding=1`}
                  title={movie.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <>
                  {movie.backdrop_path || movie.poster_path ? (
                    <img
                      src={
                        movie.backdrop_path
                          ? `${BACKDROP_CDN}${movie.backdrop_path}`
                          : `${IMG_CDN}${movie.poster_path}`
                      }
                      alt={movie.title}
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full bg-neutral-900 flex items-center justify-center text-gray-500">
                      <Film className="w-12 h-12" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-neutral-900/40 to-transparent" />

                  {/* Play Action on Backdrop */}
                  <div className="absolute bottom-6 left-6 right-6 flex flex-col gap-3">
                    <h1
                      id="modal-movie-title"
                      className="text-2xl sm:text-4xl font-extrabold drop-shadow-md"
                    >
                      {movie.title}
                    </h1>

                    <div className="flex flex-wrap items-center gap-3">
                      {trailerKey && (
                        <button
                          type="button"
                          onClick={() => setIsPlayingTrailer(true)}
                          className="px-6 py-2.5 bg-white hover:bg-neutral-200 text-black font-bold rounded-lg transition shadow flex items-center gap-2 text-sm sm:text-base"
                        >
                          <Play className="w-5 h-5 fill-black" />
                          <span>Watch Trailer</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleToggleWatchlist}
                        className={`p-2.5 rounded-lg border text-sm font-semibold transition flex items-center gap-2 ${
                          isInWatchlist
                            ? "bg-neutral-800 border-emerald-500 text-emerald-400"
                            : "bg-neutral-800/80 hover:bg-neutral-700 border-neutral-700 text-white"
                        }`}
                      >
                        {isInWatchlist ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span>In My List</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-4 h-4" />
                            <span>Add to My List</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleFavorites}
                        aria-label={
                          isFavorite
                            ? "Remove from Favorites"
                            : "Add to Favorites"
                        }
                        className={`p-2.5 rounded-lg border transition ${
                          isFavorite
                            ? "bg-red-950/80 border-red-500 text-red-500"
                            : "bg-neutral-800/80 hover:bg-neutral-700 border-neutral-700 text-gray-300 hover:text-white"
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isFavorite ? "fill-red-500" : ""
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Body Content */}
            <div className="p-6 md:p-8 space-y-6">
              {/* Metadata Badges */}
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-gray-300">
                {movie.vote_average > 0 && (
                  <span className="flex items-center gap-1 text-amber-400 font-bold bg-amber-400/10 px-2.5 py-1 rounded-md border border-amber-400/20">
                    <Star className="w-4 h-4 fill-amber-400" />
                    <span>{movie.vote_average.toFixed(1)} / 10</span>
                  </span>
                )}
                {releaseYear && (
                  <span className="flex items-center gap-1 bg-neutral-800 px-2.5 py-1 rounded-md">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    <span>{releaseYear}</span>
                  </span>
                )}
                {runtimeString && (
                  <span className="flex items-center gap-1 bg-neutral-800 px-2.5 py-1 rounded-md">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    <span>{runtimeString}</span>
                  </span>
                )}
                {movie.genres?.map((g) => (
                  <span
                    key={g.id}
                    className="bg-neutral-800/90 text-gray-300 px-2.5 py-1 rounded-md text-xs font-medium border border-neutral-700"
                  >
                    {g.name}
                  </span>
                ))}
              </div>

              {/* Tagline & Overview */}
              {movie.tagline && (
                <p className="italic text-gray-400 text-sm font-medium">
                  &ldquo;{movie.tagline}&rdquo;
                </p>
              )}
              <p className="text-gray-200 text-sm sm:text-base leading-relaxed">
                {movie.overview || "No overview available for this title."}
              </p>

              {/* Cast & Crew Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-neutral-800 text-sm">
                <div>
                  <span className="text-gray-500 font-medium">Director: </span>
                  <span className="text-gray-300 font-semibold">
                    {director || "Not listed"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 font-medium">Starring: </span>
                  <span className="text-gray-300">
                    {credits?.cast
                      ?.slice(0, 5)
                      .map((c) => c.name)
                      .join(", ") || "Cast details not available"}
                  </span>
                </div>
              </div>

              {/* Similar Movies Section */}
              {similarMovies.length > 0 && (
                <div className="pt-6 border-t border-neutral-800">
                  <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-white">
                    <Film className="w-4 h-4 text-red-500" />
                    <span>More Like This</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                    {similarMovies.map((similar) => (
                      <button
                        key={similar.id}
                        type="button"
                        onClick={() => dispatch(setSelectedMovieId(similar.id))}
                        className="group relative text-left cursor-pointer rounded-lg overflow-hidden bg-neutral-800 border border-neutral-700/50 hover:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600 transition duration-200 transform hover:-translate-y-1"
                      >
                        {similar.poster_path ? (
                          <img
                            src={`${IMG_CARD_CDN}${similar.poster_path}`}
                            alt={similar.title}
                            className="w-full h-36 object-cover"
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <div className="w-full h-36 flex items-center justify-center p-2 text-center text-xs text-gray-400 bg-neutral-800">
                            {similar.title}
                          </div>
                        )}
                        <div className="p-2 bg-neutral-900 text-xs truncate">
                          <p className="font-semibold text-gray-200 truncate">
                            {similar.title}
                          </p>
                          <span className="text-gray-400">
                            ⭐ {similar.vote_average?.toFixed(1) || "N/A"}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-gray-400">
            Movie details could not be loaded.
          </div>
        )}
      </div>
    </div>
  );
};

export default MovieDetailsModal;
