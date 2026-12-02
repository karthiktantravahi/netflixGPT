import React, { useState, Suspense, lazy } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import Header from "./Header";
import { useAuth } from "../context/AuthContext";
import {
  updateUserPreferences,
  clearSearchHistory,
  clearWatchHistory,
  removeFromWatchHistory,
} from "../services/firestoreService";
import {
  setPreferences,
  clearWatchHistoryState,
  removeFromWatchHistoryState,
  clearSearchHistoryState,
  setSyncError,
  clearSyncError,
} from "../utils/userDataSlice";
import { setSelectedMovieId } from "../utils/moviesSlice";
import { setGptSearchView, setPendingPrompt } from "../utils/gptSlice";
import { changeLanguage } from "../utils/configslice";
import { useToast } from "../context/ToastContext";
import {
  USER_AVATAR,
  IMG_CARD_CDN,
  DISCOVERY_GENRE_OPTIONS,
  SUPPORTED_LANGUAGES,
  DEFAULT_USER_PREFERENCES,
  MOOD_PILLS,
} from "../utils/constants";

const MovieDetailsModal = lazy(() => import("./MovieDetailsModal"));
import {
  Heart,
  Bookmark,
  History,
  Sparkles,
  Trash2,
  Calendar,
  Mail,
  LogOut,
  Film,
  SlidersHorizontal,
  Save,
  Check,
  Search,
  X,
} from "lucide-react";

const Profile = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, signOutUser } = useAuth();
  const selectedMovieId = useSelector((state) => state.movies?.selectedMovieId);
  const {
    watchlist,
    favorites,
    watchHistory,
    searchHistory,
    preferences,
    profileCreatedAt,
    isPreferencesLoaded,
    isHistoryLoaded,
  } = useSelector((state) => state.userData);
  const { showToast } = useToast();

  const [localPrefEdits, setLocalPrefEdits] = useState(null);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  const draftPrefs = {
    ...DEFAULT_USER_PREFERENCES,
    ...(preferences || {}),
    ...(localPrefEdits || {}),
  };

  const toggleArrayPref = (field, value) => {
    const base = {
      ...DEFAULT_USER_PREFERENCES,
      ...(preferences || {}),
      ...(localPrefEdits || {}),
    };
    const current = base[field] || [];
    const updated = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    setLocalPrefEdits({ ...(localPrefEdits || {}), [field]: updated });
  };

  const updatePrefField = (field, value) => {
    setLocalPrefEdits((prev) => ({ ...(prev || {}), [field]: value }));
  };

  const handleSavePreferences = async () => {
    if (!user?.uid) return;
    setIsSavingPrefs(true);
    try {
      const saved = await updateUserPreferences(user.uid, draftPrefs);
      dispatch(setPreferences({ preferences: saved, uid: user.uid, updatedAt: saved.updatedAt }));
      dispatch(clearSyncError());
      setLocalPrefEdits(null);
      if (saved.lang) {
        dispatch(changeLanguage(saved.lang));
      }
      showToast("Discovery preferences saved!", "success");
    } catch (err) {
      dispatch(setSyncError(err?.message || "Failed to save preferences."));
      showToast("Failed to save preferences. Please try again.", "error");
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleClearSearchHistory = async () => {
    if (!user?.uid) return;
    try {
      await clearSearchHistory(user.uid);
      dispatch(clearSearchHistoryState());
      showToast("AI search history cleared.", "info");
    } catch (err) {
      dispatch(setSyncError(err?.message || "Failed to clear search history."));
      showToast("Failed to clear search history.", "error");
    }
  };

  const handleClearWatchHistory = async () => {
    if (!user?.uid) return;
    try {
      await clearWatchHistory(user.uid);
      dispatch(clearWatchHistoryState());
      showToast("Viewing history cleared.", "info");
    } catch (err) {
      dispatch(setSyncError(err?.message || "Failed to clear viewing history."));
      showToast("Failed to clear viewing history.", "error");
    }
  };

  const handleRemoveWatchHistoryItem = async (e, movie) => {
    e.stopPropagation();
    if (!user?.uid || !movie?.id) return;
    try {
      await removeFromWatchHistory(user.uid, movie.id);
      dispatch(removeFromWatchHistoryState(movie.id));
      showToast(`Removed "${movie.title}" from viewing history`, "info");
    } catch (err) {
      dispatch(setSyncError(err?.message || "Failed to remove viewing history item."));
      showToast("Failed to remove history entry.", "error");
    }
  };

  const handleRerunSearch = (queryText) => {
    if (!queryText) return;
    dispatch(setPendingPrompt(queryText));
    dispatch(setGptSearchView(true));
    navigate("/browse");
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      navigate("/");
    } catch {
      showToast("Error signing out.", "error");
    }
  };

  const handleCardKeyDown = (e, movieId) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      dispatch(setSelectedMovieId(movieId));
    }
  };

  const memberSinceYear = profileCreatedAt
    ? new Date(profileCreatedAt).getFullYear()
    : user?.createdAt
    ? new Date(user.createdAt).getFullYear()
    : new Date().getFullYear();

  return (
    <div className="min-h-screen bg-neutral-950 text-white pb-24 selection:bg-red-600">
      <Header />
      {selectedMovieId && (
        <Suspense fallback={null}>
          <MovieDetailsModal />
        </Suspense>
      )}

      <div className="pt-24 sm:pt-28 max-w-6xl mx-auto px-4 sm:px-8 space-y-8">
        {/* Profile Header Banner */}
        <div className="bg-gradient-to-r from-neutral-900 via-neutral-900/90 to-red-950/40 p-6 sm:p-8 rounded-2xl border border-neutral-800 shadow-2xl flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <img
            src={user?.photoURL || USER_AVATAR}
            alt="Profile Avatar"
            onError={(e) => {
              e.currentTarget.src = USER_AVATAR;
            }}
            className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-2 border-red-600 shadow-xl object-cover"
          />

          <div className="flex-1 text-center sm:text-left space-y-2">
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              {user?.displayName || "Netflix Explorer"}
            </h1>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs sm:text-sm text-gray-400">
              <span className="flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-gray-400" />
                <span>{user?.email || "No email linked"}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-gray-400" />
                <span>Member since {memberSinceYear}</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="px-4 py-2 bg-neutral-800 hover:bg-red-700/80 border border-neutral-700 hover:border-red-600 text-sm font-semibold rounded-lg transition flex items-center gap-2 shadow"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-neutral-900/80 border border-neutral-800 p-5 rounded-xl shadow flex items-center gap-4">
            <div className="p-3 bg-red-600/20 text-red-500 rounded-xl">
              <Bookmark className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-bold">{watchlist?.length || 0}</p>
              <p className="text-xs text-gray-400 font-medium">In Watchlist</p>
            </div>
          </div>

          <div className="bg-neutral-900/80 border border-neutral-800 p-5 rounded-xl shadow flex items-center gap-4">
            <div className="p-3 bg-pink-600/20 text-pink-500 rounded-xl">
              <Heart className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-bold">{favorites?.length || 0}</p>
              <p className="text-xs text-gray-400 font-medium">Favorites</p>
            </div>
          </div>

          <div className="bg-neutral-900/80 border border-neutral-800 p-5 rounded-xl shadow flex items-center gap-4">
            <div className="p-3 bg-cyan-600/20 text-cyan-500 rounded-xl">
              <History className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-bold">{watchHistory?.length || 0}</p>
              <p className="text-xs text-gray-400 font-medium">Viewed Titles</p>
            </div>
          </div>

          <div className="bg-neutral-900/80 border border-neutral-800 p-5 rounded-xl shadow flex items-center gap-4">
            <div className="p-3 bg-purple-600/20 text-purple-400 rounded-xl">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-bold">{searchHistory?.length || 0}</p>
              <p className="text-xs text-gray-400 font-medium">AI Queries</p>
            </div>
          </div>
        </div>

        {/* Discovery Preferences Management */}
        <section
          aria-labelledby="discovery-prefs-heading"
          className="bg-neutral-900/70 border border-neutral-800 p-6 rounded-2xl shadow-xl space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-800">
            <div>
              <h2
                id="discovery-prefs-heading"
                className="text-xl font-bold flex items-center gap-2 text-white"
              >
                <SlidersHorizontal className="w-5 h-5 text-purple-400" />
                <span>Movie Discovery Preferences</span>
              </h2>
              <p className="text-xs text-gray-400 mt-1">
                Customize your default genres, moods, and AI personalization behavior.
              </p>
            </div>

            <button
              type="button"
              disabled={isSavingPrefs}
              onClick={handleSavePreferences}
              className="px-5 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition flex items-center justify-center gap-2 shadow-lg self-start sm:self-auto"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingPrefs ? "Saving..." : "Save Preferences"}</span>
            </button>
          </div>

          {!isPreferencesLoaded && user?.uid ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-8 bg-neutral-800 rounded-lg w-1/2" />
              <div className="h-20 bg-neutral-800 rounded-lg w-full" />
            </div>
          ) : (
            <div className="space-y-6">
              {/* Favorite Genres */}
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2.5">
                  Favorite Genres
                </span>
                <div className="flex flex-wrap gap-2">
                  {DISCOVERY_GENRE_OPTIONS.map((genre) => {
                    const selected = (draftPrefs.favoriteGenres || []).includes(
                      genre
                    );
                    return (
                      <button
                        key={genre}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleArrayPref("favoriteGenres", genre)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition flex items-center gap-1.5 ${
                          selected
                            ? "bg-red-600/90 border-red-400 text-white"
                            : "bg-neutral-800 border-neutral-700 text-gray-300 hover:border-gray-500"
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        <span>{genre}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preferred Moods */}
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2.5">
                  Preferred Moods
                </span>
                <div className="flex flex-wrap gap-2">
                  {MOOD_PILLS.map((pill) => {
                    const selected = (draftPrefs.preferredMoods || []).includes(
                      pill.label
                    );
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          toggleArrayPref("preferredMoods", pill.label)
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition flex items-center gap-1.5 ${
                          selected
                            ? "bg-purple-600 border-purple-400 text-white"
                            : "bg-neutral-800 border-neutral-700 text-gray-300 hover:border-gray-500"
                        }`}
                      >
                        <span>{pill.emoji}</span>
                        <span>{pill.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Era, Runtime, Language & Personalization Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div>
                  <label
                    htmlFor="pref-decade"
                    className="block text-gray-400 font-semibold mb-1.5"
                  >
                    Preferred Era
                  </label>
                  <select
                    id="pref-decade"
                    value={draftPrefs.preferredDecade || "all"}
                    onChange={(e) =>
                      updatePrefField("preferredDecade", e.target.value)
                    }
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-lg p-2.5 text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="all">Any Era</option>
                    <option value="2020s">2020s</option>
                    <option value="2010s">2010s</option>
                    <option value="2000s">2000s</option>
                    <option value="1990s">1990s</option>
                    <option value="1980s">1980s</option>
                    <option value="classic">Pre-1980 Classics</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pref-runtime"
                    className="block text-gray-400 font-semibold mb-1.5"
                  >
                    Preferred Runtime
                  </label>
                  <select
                    id="pref-runtime"
                    value={draftPrefs.preferredRuntime || "all"}
                    onChange={(e) =>
                      updatePrefField("preferredRuntime", e.target.value)
                    }
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-lg p-2.5 text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="all">Any Duration</option>
                    <option value="short">Under 90 mins</option>
                    <option value="standard">90 - 120 mins</option>
                    <option value="epic">150+ mins</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pref-lang"
                    className="block text-gray-400 font-semibold mb-1.5"
                  >
                    AI Language
                  </label>
                  <select
                    id="pref-lang"
                    value={draftPrefs.lang || "en"}
                    onChange={(e) => updatePrefField("lang", e.target.value)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-lg p-2.5 text-white focus:outline-none focus:border-purple-500"
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.identifier} value={l.identifier}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-2 p-2.5 bg-neutral-800 border border-neutral-700 rounded-lg cursor-pointer hover:border-purple-500 transition select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(draftPrefs.usePersonalization)}
                      onChange={(e) =>
                        updatePrefField("usePersonalization", e.target.checked)
                      }
                      className="rounded text-purple-600 focus:ring-purple-500 w-4 h-4 bg-neutral-900 border-neutral-600"
                    />
                    <span className="text-gray-200 font-semibold">
                      Personalize AI Search
                    </span>
                  </label>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Favorite Movies Section */}
        <section className="bg-neutral-900/60 border border-neutral-800/80 p-6 rounded-2xl shadow-xl space-y-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Heart className="w-5 h-5 text-red-500 fill-red-500" />
            <span>Favorite Movies</span>
            <span className="text-sm text-gray-400 font-normal">
              ({favorites?.length || 0})
            </span>
          </h2>

          {favorites?.length > 0 ? (
            <div className="flex gap-4 overflow-x-scroll scrollbar-hide py-2">
              {favorites.map((movie) => (
                <div
                  key={movie.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => dispatch(setSelectedMovieId(movie.id))}
                  onKeyDown={(e) => handleCardKeyDown(e, movie.id)}
                  aria-label={`Open ${movie.title}`}
                  className="w-32 sm:w-36 shrink-0 cursor-pointer rounded-lg overflow-hidden bg-neutral-800 border border-neutral-700 hover:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600 transition transform hover:scale-105"
                >
                  {movie.poster_path ? (
                    <img
                      src={`${IMG_CARD_CDN}${movie.poster_path}`}
                      alt={movie.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-44 object-cover"
                    />
                  ) : (
                    <div className="w-full h-44 flex items-center justify-center p-2 text-center text-xs text-gray-400 bg-neutral-800">
                      {movie.title}
                    </div>
                  )}
                  <div className="p-2 bg-neutral-900 truncate">
                    <p className="text-xs font-semibold text-white truncate">
                      {movie.title}
                    </p>
                    <span className="text-[10px] text-amber-400">
                      ⭐ {movie.vote_average?.toFixed(1) || "N/A"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 text-sm italic py-2">
              You haven&apos;t added any favorites yet. Open any movie and click the heart icon.
            </p>
          )}
        </section>

        {/* Recently Viewed Movies */}
        <section className="bg-neutral-900/60 border border-neutral-800/80 p-6 rounded-2xl shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Film className="w-5 h-5 text-cyan-400" />
              <span>Recently Viewed</span>
            </h2>
            {watchHistory?.length > 0 && (
              <button
                type="button"
                onClick={handleClearWatchHistory}
                className="text-xs text-gray-400 hover:text-red-400 flex items-center gap-1 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            )}
          </div>

          {!isHistoryLoaded && user?.uid ? (
            <div className="flex gap-4 overflow-hidden py-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="w-32 sm:w-36 h-48 bg-neutral-800 rounded-lg animate-pulse shrink-0"
                />
              ))}
            </div>
          ) : watchHistory?.length > 0 ? (
            <div className="flex gap-4 overflow-x-scroll scrollbar-hide py-2">
              {watchHistory.map((movie) => (
                <div
                  key={movie.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => dispatch(setSelectedMovieId(movie.id))}
                  onKeyDown={(e) => handleCardKeyDown(e, movie.id)}
                  aria-label={`Open ${movie.title}`}
                  className="group relative w-32 sm:w-36 shrink-0 cursor-pointer rounded-lg overflow-hidden bg-neutral-800 border border-neutral-700 hover:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition transform hover:scale-105"
                >
                  <button
                    type="button"
                    onClick={(e) => handleRemoveWatchHistoryItem(e, movie)}
                    aria-label={`Remove ${movie.title} from viewing history`}
                    className="absolute top-1.5 right-1.5 z-20 p-1 bg-black/80 hover:bg-red-600 text-gray-300 hover:text-white rounded-full opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  {movie.poster_path ? (
                    <img
                      src={`${IMG_CARD_CDN}${movie.poster_path}`}
                      alt={movie.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-44 object-cover"
                    />
                  ) : (
                    <div className="w-full h-44 flex items-center justify-center p-2 text-center text-xs text-gray-400 bg-neutral-800">
                      {movie.title}
                    </div>
                  )}
                  <div className="p-2 bg-neutral-900 truncate">
                    <p className="text-xs font-semibold text-white truncate">
                      {movie.title}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 text-sm italic py-2">
              No recent watch history yet. Start exploring titles!
            </p>
          )}
        </section>

        {/* AI Search History */}
        <section className="bg-neutral-900/60 border border-neutral-800/80 p-6 rounded-2xl shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold flex items-center gap-2 text-purple-400">
              <Sparkles className="w-5 h-5" />
              <span>Recent AI Discovery Queries</span>
            </h2>
            {searchHistory?.length > 0 && (
              <button
                type="button"
                onClick={handleClearSearchHistory}
                className="text-xs text-gray-400 hover:text-red-400 flex items-center gap-1 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {searchHistory?.length > 0 ? (
            <div className="space-y-3 pt-2">
              {searchHistory.map((item) => (
                <div
                  key={item.id}
                  className="p-3 bg-neutral-900 rounded-lg border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm text-gray-200">
                      &ldquo;{item.query}&rdquo;
                    </p>
                    {item.recommendedTitles?.length > 0 && (
                      <p className="text-xs text-gray-400 mt-1">
                        Recommended: {item.recommendedTitles.join(", ")}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRerunSearch(item.query)}
                    className="self-start sm:self-auto px-3 py-1.5 bg-purple-950/70 hover:bg-purple-800/80 border border-purple-500/40 text-purple-200 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 shrink-0"
                  >
                    <Search className="w-3 h-3" />
                    <span>Re-run</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 text-sm italic py-2">
              No search history yet. Ask Gemini for movie recommendations in AI Search!
            </p>
          )}
        </section>
      </div>
    </div>
  );
};

export default Profile;
