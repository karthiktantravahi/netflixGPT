import React, { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import Header from "./Header";
import MovieDetailsModal from "./MovieDetailsModal";
import { useAuth } from "../context/AuthContext";
import {
  getUserProfile,
  getWatchHistory,
  getSearchHistory,
  clearSearchHistory,
} from "../services/firestoreService";
import { setSelectedMovieId } from "../utils/moviesSlice";
import { useToast } from "../context/ToastContext";
import { USER_AVATAR, IMG_CDN } from "../utils/constants";
import {
  User,
  Heart,
  Bookmark,
  History,
  Sparkles,
  Trash2,
  Calendar,
  Mail,
  LogOut,
  Star,
  Film,
} from "lucide-react";

const Profile = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, signOutUser } = useAuth();
  const { watchlist, favorites } = useSelector((state) => state.userData);
  const { showToast } = useToast();

  const [profileData, setProfileData] = useState(null);
  const [watchHistory, setWatchHistory] = useState([]);
  const [searchHistory, setSearchHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) return;

    let isMounted = true;
    const fetchUserData = async () => {
      try {
        const [profile, history, searches] = await Promise.all([
          getUserProfile(user.uid),
          getWatchHistory(user.uid, 12),
          getSearchHistory(user.uid, 10),
        ]);

        if (isMounted) {
          setProfileData(profile);
          setWatchHistory(history);
          setSearchHistory(searches);
        }
      } catch (err) {
        console.warn("[PROFILE] Error fetching profile data:", err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchUserData();

    return () => {
      isMounted = false;
    };
  }, [user?.uid]);

  const handleClearHistory = async () => {
    if (!user?.uid) return;
    try {
      await clearSearchHistory(user.uid);
      setSearchHistory([]);
      showToast("AI search history cleared.", "info");
    } catch {
      showToast("Failed to clear search history.", "error");
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      navigate("/");
    } catch {
      showToast("Error signing out.", "error");
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-white pb-24 selection:bg-red-600">
      <Header />
      <MovieDetailsModal />

      <div className="pt-24 sm:pt-28 max-w-6xl mx-auto px-4 sm:px-8 space-y-8">
        {/* Profile Header Banner */}
        <div className="bg-gradient-to-r from-neutral-900 via-neutral-900/90 to-red-950/40 p-6 sm:p-8 rounded-2xl border border-neutral-800 shadow-2xl flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <img
            src={user?.photoURL || USER_AVATAR}
            alt="Profile Avatar"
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
                <span>Member since {new Date().getFullYear()}</span>
              </span>
            </div>
          </div>

          <button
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

        {/* Favorite Movies Section */}
        <div className="bg-neutral-900/60 border border-neutral-800/80 p-6 rounded-2xl shadow-xl space-y-4">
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
                  onClick={() => dispatch(setSelectedMovieId(movie.id))}
                  className="w-32 sm:w-36 shrink-0 cursor-pointer rounded-lg overflow-hidden bg-neutral-800 border border-neutral-700 hover:border-red-600 transition transform hover:scale-105"
                >
                  {movie.poster_path ? (
                    <img
                      src={`${IMG_CDN}${movie.poster_path}`}
                      alt={movie.title}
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
        </div>

        {/* Recently Viewed Movies */}
        <div className="bg-neutral-900/60 border border-neutral-800/80 p-6 rounded-2xl shadow-xl space-y-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Film className="w-5 h-5 text-cyan-400" />
            <span>Recently Viewed</span>
          </h2>

          {watchHistory?.length > 0 ? (
            <div className="flex gap-4 overflow-x-scroll scrollbar-hide py-2">
              {watchHistory.map((movie) => (
                <div
                  key={movie.id}
                  onClick={() => dispatch(setSelectedMovieId(movie.id))}
                  className="w-32 sm:w-36 shrink-0 cursor-pointer rounded-lg overflow-hidden bg-neutral-800 border border-neutral-700 hover:border-cyan-500 transition transform hover:scale-105"
                >
                  {movie.poster_path ? (
                    <img
                      src={`${IMG_CDN}${movie.poster_path}`}
                      alt={movie.title}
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
        </div>

        {/* AI Search History */}
        <div className="bg-neutral-900/60 border border-neutral-800/80 p-6 rounded-2xl shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold flex items-center gap-2 text-purple-400">
              <Sparkles className="w-5 h-5" />
              <span>Recent AI Discovery Queries</span>
            </h2>
            {searchHistory?.length > 0 && (
              <button
                onClick={handleClearHistory}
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
                  className="p-3 bg-neutral-900 rounded-lg border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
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
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 text-sm italic py-2">
              No search history yet. Ask Gemini for movie recommendations in AI Search!
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Profile;
